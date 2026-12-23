package com.ceramicerp.production;

import com.ceramicerp.common.PlantTime;
import com.ceramicerp.common.Ratios;
import com.ceramicerp.common.exception.BusinessException;
import com.ceramicerp.common.exception.NotFoundException;
import com.ceramicerp.master.Grade;
import com.ceramicerp.master.GradeRepository;
import com.ceramicerp.master.Machine;
import com.ceramicerp.master.MachineRepository;
import com.ceramicerp.master.MachineType;
import com.ceramicerp.master.Shift;
import com.ceramicerp.master.ShiftService;
import com.ceramicerp.master.TileSize;
import com.ceramicerp.organization.Plant;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.Optional;

import static com.ceramicerp.common.Entities.requireActiveIfChanged;

/** Checks shared by every production entry. */
final class ProductionRules {

    private ProductionRules() {
    }

    static void requireNotFuture(LocalDate prodDate) {
        if (prodDate.isAfter(PlantTime.today())) {
            throw new BusinessException("The production date can't be in the future");
        }
    }

    /** A few minutes of slack, because phone clocks are never exactly right. */
    static void requireNotFuture(LocalDateTime time, String what) {
        if (time.isAfter(PlantTime.now().plusMinutes(10))) {
            throw new BusinessException(what + " can't be in the future");
        }
    }

    static void requireOrder(LocalDateTime start, LocalDateTime end, String what) {
        if (end != null && end.isBefore(start)) {
            throw new BusinessException(what + " can't be before the start");
        }
    }

    /** The chosen machine must be in this plant, of the right kind, and active (unless already chosen). */
    static Machine requireMachine(MachineRepository repo, Long id, Plant plant, MachineType type, Machine current) {
        Machine m = repo.findWithPlantById(id).orElseThrow(() -> new NotFoundException("Machine", id));
        if (!m.getPlant().getId().equals(plant.getId())) {
            throw new BusinessException("Machine " + m.getCode() + " is not in plant " + plant.getCode());
        }
        if (m.getType() != type) {
            throw new BusinessException(m.getCode() + " is a " + label(m.getType()) + ", not a " + label(type));
        }
        requireActiveIfChanged(m.isActive(), current, m, "Machine " + m.getCode());
        return m;
    }

    /** Finds the chosen shift, which must be active (unless it was already chosen). */
    static Shift requireShift(ShiftService shifts, Long id, Shift current) {
        Shift shift = shifts.find(id);
        requireActiveIfChanged(shift.isActive(), current, shift, "Shift " + shift.getCode());
        return shift;
    }

    /** BALL_MILL -> "ball mill" */
    static String label(MachineType type) {
        return type.name().toLowerCase(Locale.ROOT).replace('_', ' ');
    }

    /**
     * Square metres of one tile: 600 x 1200 mm -> 0.72. Falls back to sq m per box / pieces per box
     * for a size entered without length and width. null if neither is known.
     */
    static BigDecimal sqmPerTile(TileSize size) {
        // the rule lives with the size since step 7 (the dashboard needs it too)
        return size.sqmPerTile();
    }

    /** tiles x sq m per tile, or null when the size is unknown. */
    static BigDecimal sqm(long tiles, BigDecimal sqmPerTile) {
        return sqmPerTile == null ? null : sqmPerTile.multiply(BigDecimal.valueOf(tiles)).setScale(2, RoundingMode.HALF_UP);
    }

    /** part / whole x 100 with 2 decimals, or null when the whole is 0. */
    static BigDecimal pct(long part, long whole) {
        return Ratios.pct(part, whole, 2);
    }

    /** The best grade a tile can be sold as: the active, sellable grade with the lowest sort order (Premium). */
    static Optional<Grade> topGrade(GradeRepository grades) {
        return grades.findAllByOrderBySortOrderAscNameAsc().stream()
                .filter(g -> g.isActive() && g.isSellable())
                .findFirst();
    }
}
