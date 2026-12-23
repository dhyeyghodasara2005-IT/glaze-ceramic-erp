package com.ceramicerp.store;

import com.ceramicerp.common.Entities;
import com.ceramicerp.common.Text;
import com.ceramicerp.common.exception.BusinessException;
import com.ceramicerp.common.exception.NotFoundException;
import com.ceramicerp.master.Machine;
import com.ceramicerp.master.MachineRepository;
import com.ceramicerp.master.Material;
import com.ceramicerp.master.UnitOfMeasure;
import com.ceramicerp.organization.Plant;
import com.ceramicerp.party.Party;
import com.ceramicerp.party.PartyRepository;
import com.ceramicerp.party.PartyType;
import com.ceramicerp.store.dto.StoreDocumentRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;

/** Fills a draft from what was typed, with the rules of its type. Posting and cancelling are StoreDocumentService. */
@Component
@RequiredArgsConstructor
class StoreDocumentDrafts {

    private final PartyRepository partyRepository;
    private final MachineRepository machineRepository;
    private final StoreLineLookup lineLookup;

    /** Puts what was typed on the document, checked; its number and the stock come with posting. */
    void apply(StoreDocument doc, StoreDocumentRequest req) {
        requireNotFuture(req.docDate());
        doc.setDocDate(req.docDate());
        doc.setRemarks(Text.trimToNull(req.remarks()));

        // Clear every type-specific field first, then fill only the ones this type uses.
        Party oldSupplier = doc.getSupplier();
        Machine oldMachine = doc.getMachine();
        doc.setSupplier(null);
        doc.setSupplierInvoiceNo(null);
        doc.setSupplierInvoiceDate(null);
        doc.setVehicleNo(null);
        doc.setWeighbridgeSlipNo(null);
        doc.setMachine(null);
        doc.setIssuedTo(null);
        doc.setReason(null);

        switch (doc.getDocType()) {
            case GRN -> {
                doc.setSupplier(chooseSupplier(req.supplierId(), oldSupplier));
                doc.setSupplierInvoiceNo(Text.upperOrNull(req.supplierInvoiceNo()));
                if (req.supplierInvoiceDate() != null && req.supplierInvoiceDate().isAfter(req.docDate())) {
                    throw new BusinessException("The supplier's invoice date can't be after the GRN date");
                }
                doc.setSupplierInvoiceDate(req.supplierInvoiceDate());
                doc.setVehicleNo(vehicleNo(req.vehicleNo()));
                doc.setWeighbridgeSlipNo(Text.trimToNull(req.weighbridgeSlipNo()));
            }
            case ISSUE -> {
                doc.setMachine(chooseMachine(req.machineId(), doc.getPlant(), oldMachine));
                doc.setIssuedTo(Text.trimToNull(req.issuedTo()));
            }
            case ADJUSTMENT -> {
                if (req.reason() == null) {
                    throw new BusinessException("Select the reason for the adjustment");
                }
                doc.setReason(req.reason());
            }
        }

        applyLines(doc, req.lines());
    }

    /**
     * Replaces all lines. Clearing the list and adding new ones is simplest: orphanRemoval deletes
     * the old rows. Materials / godowns already on the document may stay even if they became inactive.
     */
    private void applyLines(StoreDocument doc, List<StoreDocumentRequest.Line> reqLines) {
        StoreLineLookup.Found found = lineLookup.load(doc.getPlant(), doc.getLines(),
                reqLines.stream().map(StoreDocumentRequest.Line::materialId).toList(),
                reqLines.stream().map(StoreDocumentRequest.Line::locationId).toList());

        doc.getLines().clear();
        BigDecimal total = BigDecimal.ZERO;
        int lineNo = 0;
        for (StoreDocumentRequest.Line r : reqLines) {
            lineNo++;
            String at = "Line " + lineNo + ": ";

            Material material = found.material(r.materialId(), at);
            StoreLocation location = found.location(r.locationId(), at);

            StoreDocumentLine line = new StoreDocumentLine();
            line.setDocument(doc);
            line.setLineNo(lineNo);
            line.setMaterial(material);
            line.setLocation(location);
            line.setRemarks(Text.trimToNull(r.remarks()));
            fillQuantities(doc, line, r, material, at);

            doc.getLines().add(line);
            if (line.getValue() != null) {
                total = total.add(line.getValue());
            }
        }
        // For a GRN this is the final total; issues get their value when posted (at the average rate).
        doc.setTotalValue(total);
    }

    /** The quantity rules differ by document type. */
    private static void fillQuantities(StoreDocument doc, StoreDocumentLine line, StoreDocumentRequest.Line r,
                                       Material material, String at) {
        UnitOfMeasure unit = material.getUnit();
        switch (doc.getDocType()) {
            case GRN -> {
                BigDecimal received = r.receivedQty();
                BigDecimal rejected = r.rejectedQty() == null ? BigDecimal.ZERO : r.rejectedQty();
                if (received == null || received.signum() <= 0) {
                    throw new BusinessException(at + "enter the received quantity");
                }
                if (rejected.compareTo(received) > 0) {
                    throw new BusinessException(at + "rejected can't be more than received");
                }
                if (r.rate() == null) {
                    throw new BusinessException(at + "enter the rate");
                }
                StoreLineLookup.requireDecimals(received, unit, at);
                StoreLineLookup.requireDecimals(rejected, unit, at);
                BigDecimal accepted = received.subtract(rejected);
                line.setReceivedQty(received);
                line.setRejectedQty(rejected);
                line.setQuantity(accepted);
                line.setRate(r.rate());
                line.setValue(accepted.multiply(r.rate()).setScale(2, RoundingMode.HALF_UP));
                line.setMoisturePct(r.moisturePct());
            }
            case ISSUE -> {
                if (r.quantity() == null || r.quantity().signum() <= 0) {
                    throw new BusinessException(at + "enter the quantity to issue");
                }
                StoreLineLookup.requireDecimals(r.quantity(), unit, at);
                line.setQuantity(r.quantity());
            }
            case ADJUSTMENT -> {
                if (r.quantity() == null || r.quantity().signum() == 0) {
                    throw new BusinessException(at + "enter the quantity (+ to add, - to reduce)");
                }
                StoreLineLookup.requireDecimals(r.quantity(), unit, at);
                boolean opening = doc.getReason() == AdjustmentReason.OPENING;
                if (opening && (r.quantity().signum() < 0 || r.rate() == null)) {
                    throw new BusinessException(at + "opening stock needs a positive quantity and a rate");
                }
                line.setQuantity(r.quantity());
                // A rate only makes sense when adding stock. Reductions always go out at the average.
                if (r.quantity().signum() > 0 && r.rate() != null) {
                    line.setRate(r.rate());
                    line.setValue(r.quantity().multiply(r.rate()).setScale(2, RoundingMode.HALF_UP));
                }
            }
        }
    }

    private Party chooseSupplier(Long supplierId, Party current) {
        if (supplierId == null) {
            throw new BusinessException("Select the supplier");
        }
        Party party = partyRepository.findById(supplierId).orElseThrow(() -> new NotFoundException("Party", supplierId));
        if (party.getPartyType() != PartyType.SUPPLIER) {
            throw new BusinessException(party.getName() + " is not a supplier");
        }
        Entities.requireActiveIfChanged(party.isActive(), current, party, "Supplier " + party.getCode());
        return party;
    }

    /** Optional: material can be issued to a department or person instead of a machine. */
    private Machine chooseMachine(Long machineId, Plant plant, Machine current) {
        if (machineId == null) {
            return null;
        }
        Machine machine = machineRepository.findWithPlantById(machineId)
                .orElseThrow(() -> new NotFoundException("Machine", machineId));
        if (!machine.getPlant().getId().equals(plant.getId())) {
            throw new BusinessException("Machine " + machine.getCode() + " is not in plant " + plant.getCode());
        }
        Entities.requireActiveIfChanged(machine.isActive(), current, machine, "Machine " + machine.getCode());
        return machine;
    }

    /** "gj 36 t 1234" -> "GJ36T1234": one spelling, so searching by vehicle works. */
    private static String vehicleNo(String raw) {
        String v = Text.upperOrNull(raw);
        return v == null ? null : v.replaceAll("[\\s-]", "");
    }

    static void requireNotFuture(LocalDate date) {
        if (date.isAfter(LocalDate.now())) {
            throw new BusinessException("The date can't be in the future");
        }
    }
}
