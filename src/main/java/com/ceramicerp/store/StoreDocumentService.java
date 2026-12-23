package com.ceramicerp.store;

import com.ceramicerp.common.DocStatus;
import com.ceramicerp.common.PageResponse;
import com.ceramicerp.common.Pages;
import com.ceramicerp.common.Text;
import com.ceramicerp.common.exception.BusinessException;
import com.ceramicerp.common.exception.NotFoundException;
import com.ceramicerp.master.Material;
import com.ceramicerp.numbering.DocumentNumberService;
import com.ceramicerp.organization.Plant;
import com.ceramicerp.organization.PlantService;
import com.ceramicerp.security.PlantAccess;
import com.ceramicerp.store.dto.StoreDocumentRequest;
import com.ceramicerp.store.dto.StoreDocumentResponse;
import com.ceramicerp.store.dto.StoreDocumentSummary;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

/**
 * GRN, material issue and stock adjustment documents.
 *
 * Life of a document:
 *   DRAFT     - saved, can be edited or deleted; stock is NOT touched yet
 *   POSTED    - gets its number, stock moves; can no longer be edited
 *   CANCELLED - stock movements are reversed exactly; the document stays for the audit trail
 */
@Service
@RequiredArgsConstructor
public class StoreDocumentService {

    private final StoreDocumentRepository documentRepository;
    private final StockTransactionRepository transactionRepository;
    private final StockService stockService;
    private final StoreDocumentDrafts drafts;
    private final DocumentNumberService numberService;
    private final PlantService plantService;
    /** Other modules' checks before a GRN is posted (the lab's, since step 8d). */
    private final ObjectProvider<GrnCheck> grnChecks;

    @Transactional(readOnly = true)
    public PageResponse<StoreDocumentSummary> search(Long plantId, StoreDocType type, DocStatus status,
                                                     LocalDate from, LocalDate to, String search, int page, int size) {
        PlantAccess.require(plantId);
        String pattern = Text.likePattern(search);
        // Newest first; drafts (no number yet) sort by date like the rest.
        var pageable = Pages.newestFirst(page, size, "docDate");
        return PageResponse.of(documentRepository.search(plantId, type, status, from, to, pattern, pageable),
                StoreDocumentSummary::from);
    }

    @Transactional(readOnly = true)
    public StoreDocumentResponse get(Long id) {
        return StoreDocumentResponse.from(find(id));
    }

    @Transactional
    public StoreDocumentResponse create(StoreDocumentRequest req) {
        Plant plant = plantService.findWithAccess(req.plantId());
        StoreDocument doc = new StoreDocument();
        doc.setPlant(plant);
        doc.setDocType(req.docType());
        drafts.apply(doc, req);
        return StoreDocumentResponse.from(documentRepository.save(doc));
    }

    @Transactional
    public StoreDocumentResponse update(Long id, StoreDocumentRequest req) {
        StoreDocument doc = find(id);
        requireTypedInStore(doc);
        doc.requireDraft("edited");
        if (!doc.getPlant().getId().equals(req.plantId()) || doc.getDocType() != req.docType()) {
            throw new BusinessException("A document can't be moved to another plant or type");
        }
        drafts.apply(doc, req);
        return StoreDocumentResponse.from(doc);
    }

    @Transactional
    public void deleteDraft(Long id) {
        StoreDocument doc = find(id);
        requireTypedInStore(doc);
        doc.requireDraft("deleted");
        documentRepository.delete(doc);
    }

    /** Gives the document its number and moves the stock - all in one transaction, all or nothing. */
    @Transactional
    public StoreDocumentResponse post(Long id) {
        StoreDocument doc = find(id);
        requireTypedInStore(doc);
        doc.requireDraft("posted");
        postDocument(doc);
        return StoreDocumentResponse.from(doc);
    }

    private void postDocument(StoreDocument doc) {
        StoreDocumentDrafts.requireNotFuture(doc.getDocDate());
        if (doc.getDocType() == StoreDocType.GRN) {
            grnChecks.orderedStream().forEach(check -> check.beforePost(doc));
        }

        doc.setDocNo(numberService.next(doc.getPlant(), doc.getDocType(), doc.getDocDate()));

        // Always lock balance rows in the same order (godown, then material). If two people post
        // documents with the same materials at once, both wait in line instead of deadlocking.
        List<StoreDocumentLine> ordered = doc.getLines().stream()
                .sorted(Comparator.comparing((StoreDocumentLine l) -> l.getLocation().getId())
                        .thenComparing(l -> l.getMaterial().getId()))
                .toList();

        BigDecimal total = BigDecimal.ZERO;
        for (StoreDocumentLine line : ordered) {
            if (line.getQuantity().signum() == 0) {
                continue;  // a GRN line where everything was rejected moves no stock
            }
            boolean issue = doc.getDocType() == StoreDocType.ISSUE;
            BigDecimal movementQty = issue ? line.getQuantity().negate() : line.getQuantity();
            BigDecimal rate = issue || movementQty.signum() < 0 ? null : line.getRate();
            var result = stockService.apply(doc, line,
                    new StockService.Movement(line.getLocation(), line.getMaterial(), movementQty, rate, null));

            // Copy back what the engine used, so issue lines show the value they took out.
            line.setRate(result.rate());
            line.setValue(issue ? result.value().negate() : result.value());
            total = total.add(line.getValue());
        }

        doc.setTotalValue(total);
        doc.markPosted();
    }

    /**
     * Reverses every stock movement of the document with the SAME quantity and value it moved,
     * so the stock value comes back exactly. Fails if the stock was already used
     * (e.g. cancelling a GRN whose material has been issued).
     */
    @Transactional
    public StoreDocumentResponse cancel(Long id, String reason) {
        StoreDocument doc = find(id);
        requireTypedInStore(doc);
        cancelDocument(doc, reason);
        return StoreDocumentResponse.from(doc);
    }

    private void cancelDocument(StoreDocument doc, String reason) {
        doc.requirePosted("document");

        List<StockTransaction> movements = transactionRepository.findByDocumentIdAndReversalFalseOrderByIdAsc(doc.getId())
                .stream()
                .sorted(Comparator.comparing((StockTransaction t) -> t.getLocation().getId())
                        .thenComparing(t -> t.getMaterial().getId()))
                .toList();
        try {
            for (StockTransaction t : movements) {
                stockService.reverse(doc, t);
            }
        } catch (BusinessException e) {
            throw new BusinessException("Can't cancel " + doc.getDocNo() + ". " + e.getMessage());
        }

        doc.markCancelled(reason);
    }

    // ------------------------------------------------------------------ for other modules

    /**
     * Makes and posts an ISSUE for another module, e.g. the raw material behind a ball mill charge.
     * Runs inside the caller's transaction (MANDATORY): if the caller fails later, the issue and its
     * stock movement are rolled back with it. The caller must already have checked plant access.
     *
     * @param origin who made it ("BODY_BATCH"); the store screens then refuse to edit or cancel it
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public StoreDocument postIssueFor(String origin, StoreDocumentRequest req) {
        StoreDocument doc = new StoreDocument();
        doc.setPlant(plantService.find(req.plantId()));
        doc.setDocType(StoreDocType.ISSUE);
        doc.setOrigin(origin);
        drafts.apply(doc, req);
        documentRepository.save(doc);
        postDocument(doc);
        return doc;
    }

    /**
     * The lab's verdict on one material of a draft GRN (step 8d). Rejected: its lines are rejected in full, so none of
     * it enters stock. Accepted after a rejection: lines rejected in full are received again. Lines the store keeper
     * rejected only in part are left alone. The moisture the lab found, if any, goes on the lines.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void labVerdict(StoreDocument grn, Material material, boolean rejected, BigDecimal moisturePct) {
        if (grn.getDocType() != StoreDocType.GRN || grn.getStatus() != DocStatus.DRAFT) {
            throw new BusinessException("Only a draft GRN takes the lab's result");
        }
        BigDecimal total = BigDecimal.ZERO;
        for (StoreDocumentLine line : grn.getLines()) {
            if (line.getMaterial().getId().equals(material.getId())) {
                boolean allRejected = line.getRejectedQty() != null && line.getRejectedQty().compareTo(line.getReceivedQty()) == 0;
                if (rejected) {
                    line.setRejectedQty(line.getReceivedQty());
                } else if (allRejected) {
                    line.setRejectedQty(BigDecimal.ZERO);
                }
                line.setQuantity(line.getReceivedQty().subtract(line.getRejectedQty()));
                line.setValue(line.getQuantity().multiply(line.getRate()).setScale(2, RoundingMode.HALF_UP));
                if (moisturePct != null) {
                    line.setMoisturePct(moisturePct);
                }
            }
            total = total.add(line.getValue() == null ? BigDecimal.ZERO : line.getValue());
        }
        grn.setTotalValue(total);
    }

    /** Reverses a document made with {@link #postIssueFor}, inside the caller's transaction. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void cancelFor(StoreDocument doc, String reason) {
        cancelDocument(doc, reason);
    }

    /** Loads the document with its lines and checks plant access. */
    private StoreDocument find(Long id) {
        StoreDocument doc = documentRepository.findWithDetailsById(id)
                .orElseThrow(() -> new NotFoundException("Store document", id));
        PlantAccess.require(doc.getPlant().getId());
        return doc;
    }

    /** An issue made by production belongs to production: change or cancel it there, not here. */
    private static void requireTypedInStore(StoreDocument doc) {
        if (doc.getOrigin() != null) {
            throw new BusinessException(doc.getDocNo() + " was made automatically (" + doc.getIssuedTo()
                    + "). Change or cancel it from Production.");
        }
    }

}
