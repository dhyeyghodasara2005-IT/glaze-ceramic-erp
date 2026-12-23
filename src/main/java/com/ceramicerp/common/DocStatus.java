package com.ceramicerp.common;

/**
 * Life of a document (see PostedDocument):
 * DRAFT (editable, no stock effect) -> POSTED (stock changed, read-only) -> CANCELLED (stock reversed).
 */
public enum DocStatus {
    DRAFT,
    POSTED,
    CANCELLED
}
