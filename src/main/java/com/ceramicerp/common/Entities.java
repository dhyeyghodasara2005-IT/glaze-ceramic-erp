package com.ceramicerp.common;

import com.ceramicerp.common.exception.BusinessException;

import java.util.Collection;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Small rules that hold for any record. */
public final class Entities {

    private Entities() {
    }

    /** Loaded records by their id, to look each one up without another query. */
    public static <T extends BaseEntity> Map<Long, T> byId(Collection<T> items) {
        return items.stream().collect(Collectors.toMap(BaseEntity::getId, Function.identity()));
    }

    /**
     * Picking an inactive record is refused - unless this one already uses it
     * (editing an old design whose size was retired must still be possible).
     *
     * @param active  is the chosen record active?
     * @param current what is used now (null for a new record)
     * @param chosen  what the user picked
     * @param what    its name in the message: "Supplier SUP-3"
     */
    public static void requireActiveIfChanged(boolean active, BaseEntity current, BaseEntity chosen, String what) {
        boolean unchanged = current != null && current.getId().equals(chosen.getId());
        if (!active && !unchanged) {
            throw new BusinessException(what + " is inactive. Choose an active one.");
        }
    }
}
