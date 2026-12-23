package com.ceramicerp.production;

import com.ceramicerp.common.PostedDocument;
import com.ceramicerp.master.Machine;
import com.ceramicerp.master.Shift;
import com.ceramicerp.organization.Plant;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * One shift of one press and its dryer: green tiles pressed, rejects, powder and settings. DRAFT -> POSTED -> CANCELLED.
 * There is no design here - the design goes on at the printer - so a press entry has no lot. The lots it fed are
 * the ones glazed in the same shift on its line (see LotPressMatch).
 */
@Getter
@Setter
@Entity
@Table(name = "press_entries")
public class PressEntry extends PostedDocument {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "plant_id", nullable = false)
    private Plant plant;

    @Column(length = 40)
    private String entryNo;

    @Column(nullable = false)
    private LocalDate prodDate;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "shift_id", nullable = false)
    private Shift shift;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "press_id", nullable = false)
    private Machine press;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "dryer_id")
    private Machine dryer;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "silo_id", nullable = false)
    private Machine silo;

    @Column(nullable = false)
    private int pressedCount;

    @Column(nullable = false)
    private int pressRejects;

    @Column(nullable = false)
    private int dryerRejects;

    @Column(precision = 6, scale = 2)
    private BigDecimal greenWeightKg;

    @Column(nullable = false, precision = 10, scale = 3)
    private BigDecimal powderTon;

    /** Drawn beyond what the silo had on record - real production, but its origin is unknown. */
    @Column(nullable = false, precision = 10, scale = 3)
    private BigDecimal untracedTon = BigDecimal.ZERO;

    @Column(precision = 6, scale = 1)
    private BigDecimal pressure;

    @Column(precision = 4, scale = 1)
    private BigDecimal cyclesPerMin;

    @Column(precision = 5, scale = 2)
    private BigDecimal thicknessMm;

    @Column(precision = 5, scale = 1)
    private BigDecimal dryerTemp;

    @Column(precision = 4, scale = 2)
    private BigDecimal dryerMoisture;

    @Column(length = 500)
    private String remarks;

    /** Filled when posted: which spray runs' powder went into these tiles. */
    @OneToMany(mappedBy = "entry", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<PressEntryPowder> powders = new ArrayList<>();

    /** Tiles that reached the glaze line. */
    public int goodCount() {
        return pressedCount - pressRejects - dryerRejects;
    }

    @Override
    protected String documentNo() {
        return entryNo;
    }
}
