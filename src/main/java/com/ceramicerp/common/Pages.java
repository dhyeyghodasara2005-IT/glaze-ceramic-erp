package com.ceramicerp.common;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/** Page requests for the list screens. A page below 0 or a size outside 1-100 is brought back into range. */
public final class Pages {

    private static final int MAX_SIZE = 100;

    private Pages() {
    }

    public static Pageable of(int page, int size, Sort sort) {
        return PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_SIZE), sort);
    }

    /** Newest first by this date; records of the same date with the last entered first. */
    public static Pageable newestFirst(int page, int size, String dateField) {
        return of(page, size, Sort.by(Sort.Order.desc(dateField), Sort.Order.desc("id")));
    }
}
