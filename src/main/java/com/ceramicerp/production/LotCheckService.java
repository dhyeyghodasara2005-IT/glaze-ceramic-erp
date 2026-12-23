package com.ceramicerp.production;

import com.ceramicerp.common.DocStatus;
import com.ceramicerp.common.PageResponse;
import com.ceramicerp.common.Pages;
import com.ceramicerp.common.Text;
import com.ceramicerp.common.exception.BusinessException;
import com.ceramicerp.common.exception.NotFoundException;
import com.ceramicerp.master.Shift;
import com.ceramicerp.master.ShiftService;
import com.ceramicerp.numbering.DocumentNumberService;
import com.ceramicerp.organization.Plant;
import com.ceramicerp.organization.PlantService;
import com.ceramicerp.production.dto.LotCheckRequest;
import com.ceramicerp.production.dto.LotCheckResponse;
import com.ceramicerp.security.PlantAccess;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

import static com.ceramicerp.production.ProductionRules.requireShift;

/**
 * Quality checks in the cooling area. A check moves no tiles, so there is no draft: it is numbered
 * and final when saved. A wrong one is cancelled (with a reason) and entered again.
 */
@Service
@RequiredArgsConstructor
public class LotCheckService {


    private final LotCheckRepository checkRepository;
    private final LotService lotService;
    private final PlantService plantService;
    private final ShiftService shiftService;
    private final DocumentNumberService numberService;

    @Transactional(readOnly = true)
    public PageResponse<LotCheckResponse> search(Long plantId, DocStatus status, LocalDate from, LocalDate to,
                                                 String search, int page, int size) {
        PlantAccess.require(plantId);
        var pageable = Pages.newestFirst(page, size, "checkDate");
        return PageResponse.of(checkRepository.search(plantId, status, from, to, Text.likePattern(search), pageable),
                LotCheckResponse::from);
    }

    @Transactional(readOnly = true)
    public LotCheckResponse get(Long id) {
        return LotCheckResponse.from(find(id));
    }

    @Transactional
    public LotCheckResponse create(LotCheckRequest req) {
        Plant plant = plantService.findWithAccess(req.plantId());
        ProductionLot lot = lotService.forEntry(req.lotId(), plant, req.checkDate());
        Shift shift = requireShift(shiftService, req.shiftId(), null);

        LotCheck check = new LotCheck();
        check.setPlant(plant);
        check.setLot(lot);
        check.setCheckDate(req.checkDate());
        check.setShift(shift);
        check.setSamples(req.samples());
        check.setCentreBendMm(req.centreBendMm());
        check.setEdgeBendMm(req.edgeBendMm());
        check.setWarpageMm(req.warpageMm());
        check.setLengthMm(req.lengthMm());
        check.setWidthMm(req.widthMm());
        check.setThicknessMm(req.thicknessMm());
        check.setVerdict(req.verdict());
        check.setExpectedTopPct(req.expectedTopPct());
        check.setRemarks(Text.trimToNull(req.remarks()));
        check.setCheckNo(numberService.next(plant, ProductionDocType.LOT_CHECK, req.checkDate()));
        return LotCheckResponse.from(checkRepository.save(check));
    }

    /** The checker (QUALITY_CHECK) or a manager (PRODUCTION_CANCEL) - checked by the controller. */
    @Transactional
    public LotCheckResponse cancel(Long id, String reason) {
        LotCheck check = find(id);
        if (check.getStatus() != DocStatus.POSTED) {
            throw new BusinessException(check.getCheckNo() + " is already cancelled");
        }
        check.setStatus(DocStatus.CANCELLED);
        check.markCancelled(reason);
        return LotCheckResponse.from(check);
    }

    private LotCheck find(Long id) {
        LotCheck check = checkRepository.findWithDetailsById(id).orElseThrow(() -> new NotFoundException("Quality check", id));
        PlantAccess.require(check.getPlant().getId());
        return check;
    }
}
