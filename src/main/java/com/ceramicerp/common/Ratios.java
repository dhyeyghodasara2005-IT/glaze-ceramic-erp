package com.ceramicerp.common;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Divisions for reports, where "nothing to divide by" shows as a dash (null) instead of failing. */
public final class Ratios {

    private Ratios() {
    }

    /** part / whole x 100, or null when the whole is 0. */
    public static BigDecimal pct(long part, long whole, int decimals) {
        return whole == 0 ? null
                : BigDecimal.valueOf(part * 100).divide(BigDecimal.valueOf(whole), decimals, RoundingMode.HALF_UP);
    }

    /** amount per base (gas per m2, cost per box), or null when either is unknown or the base is 0. */
    public static BigDecimal per(BigDecimal amount, BigDecimal base, int decimals) {
        return amount == null || base == null || base.signum() == 0 ? null
                : amount.divide(base, decimals, RoundingMode.HALF_UP);
    }
}
