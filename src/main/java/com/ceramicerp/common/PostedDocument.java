package com.ceramicerp.common;

import com.ceramicerp.common.exception.BusinessException;
import com.ceramicerp.security.CurrentUser;
import jakarta.persistence.Column;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.MappedSuperclass;
import lombok.Getter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Locale;

/**
 * Parent of every document with the life DRAFT -> POSTED -> CANCELLED: store and warehouse documents, and the
 * press, line, packing and spray dryer entries. The status has no setter: it only changes through
 * {@link #markPosted()} and {@link #markCancelled(String)}, so it can't change without who and when.
 */
@Getter
@MappedSuperclass
public abstract class PostedDocument extends CancellableEntity {

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 20)
    private DocStatus status = DocStatus.DRAFT;

    private Instant postedAt;

    @Column(length = 100)
    private String postedBy;

    /** The number people know it by (GRN/26-27/00012). Null while it is a draft. */
    protected abstract String documentNo();

    /** Refuses anything but a draft. The action is a past participle for the message: "edited", "deleted", "posted". */
    public void requireDraft(String action) {
        if (status != DocStatus.DRAFT) {
            throw new BusinessException("Only a draft can be " + action + ". " + documentNo() + " is "
                    + status.name().toLowerCase(Locale.ROOT));
        }
    }

    /** Refuses anything but a posted one. What it is called differs: "document", "entry", "run". */
    public void requirePosted(String what) {
        if (status != DocStatus.POSTED) {
            throw new BusinessException("Only a posted " + what + " can be cancelled");
        }
    }

    public void markPosted() {
        status = DocStatus.POSTED;
        postedAt = Instant.now();
        postedBy = CurrentUser.get().getUsername();
    }

    @Override
    public void markCancelled(String reason) {
        status = DocStatus.CANCELLED;
        super.markCancelled(reason);
    }
}
