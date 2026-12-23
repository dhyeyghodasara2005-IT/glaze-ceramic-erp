package com.ceramicerp.common;

import com.ceramicerp.security.CurrentUser;
import jakarta.persistence.Column;
import jakarta.persistence.MappedSuperclass;
import lombok.Getter;

import java.time.Instant;

/**
 * A record that is never deleted once it counts: a wrong one is cancelled, and stays with who cancelled it, when
 * and why. Its own status (each kind of record has its own) is set by the service.
 */
@Getter
@MappedSuperclass
public abstract class CancellableEntity extends BaseEntity {

    private Instant cancelledAt;

    @Column(length = 100)
    private String cancelledBy;

    private String cancelReason;

    /** Notes that the logged-in user cancelled this now, and why. */
    public void markCancelled(String reason) {
        cancelledAt = Instant.now();
        cancelledBy = CurrentUser.get().getUsername();
        cancelReason = reason.trim();
    }
}
