package com.ceramicerp.store;

import com.ceramicerp.master.Material;

/** A saved line that takes a material from (or puts it in) a godown. */
public interface StoreLine {

    Material getMaterial();

    StoreLocation getLocation();
}
