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
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * One shift of one design lot through dark-room sorting and packing, entered by the packing
 * supervisor: boxes per grade + shade + caliber (the lines), and the broken pieces.
 * The totals are worked out from the lines when the entry is saved.
 */
@Getter
@Setter
@Entity
@Table(name = "pack_entries")
public class PackEntry extends PostedDocument {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "plant_id", nullable = false)
    private Plant plant;

    @Column(length = 40)
    private String entryNo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "lot_id", nullable = false)
    private ProductionLot lot;

    @Column(nullable = false)
    private LocalDate prodDate;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "shift_id", nullable = false)
    private Shift shift;

    /** The sorting line. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "machine_id", nullable = false)
    private Machine machine;

    /** piecesPacked + broken: every tile that came off the polishing line into sorting. */
    @Column(nullable = false)
    private int tilesSorted;

    @Column(nullable = false)
    private int piecesPacked;

    @Column(nullable = false)
    private int boxes;

    @Column(nullable = false)
    private int broken;

    @Column(length = 500)
    private String remarks;

    /** orphanRemoval: a row taken out of this list is deleted from the database. */
    @OneToMany(mappedBy = "entry", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("lineNo ASC")
    private List<PackEntryLine> lines = new ArrayList<>();

    @Override
    protected String documentNo() {
        return entryNo;
    }
}
