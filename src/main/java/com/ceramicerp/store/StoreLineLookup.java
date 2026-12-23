package com.ceramicerp.store;

import com.ceramicerp.common.Entities;
import com.ceramicerp.common.exception.BusinessException;
import com.ceramicerp.common.exception.NotFoundException;
import com.ceramicerp.master.Material;
import com.ceramicerp.master.MaterialRepository;
import com.ceramicerp.master.UnitOfMeasure;
import com.ceramicerp.organization.Plant;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * The materials and godowns the lines of a document point at, for store documents and ball mill charges. Each kind is
 * loaded in one query for all the lines, then checked line by line, so a message can say which line is wrong.
 */
@Component
@RequiredArgsConstructor
public class StoreLineLookup {

    private final MaterialRepository materialRepository;
    private final StoreLocationRepository locationRepository;

    /** @param saved the lines the document has now: a material or godown on one may stay even if it became inactive */
    public Found load(Plant plant, List<? extends StoreLine> saved, Collection<Long> materialIds, Collection<Long> locationIds) {
        return new Found(plant,
                saved.stream().map(l -> l.getMaterial().getId()).collect(Collectors.toSet()),
                saved.stream().map(l -> l.getLocation().getId()).collect(Collectors.toSet()),
                Entities.byId(materialRepository.findAllById(Set.copyOf(materialIds))),
                Entities.byId(locationRepository.findAllById(Set.copyOf(locationIds))));
    }

    /** {@code at} starts each message: "Line 3: ". */
    public record Found(Plant plant, Set<Long> savedMaterials, Set<Long> savedLocations,
                        Map<Long, Material> materials, Map<Long, StoreLocation> locations) {

        public Material material(Long id, String at) {
            Material material = materials.get(id);
            if (material == null) {
                throw new NotFoundException("Material", id);
            }
            if (!material.isActive() && !savedMaterials.contains(material.getId())) {
                throw new BusinessException(at + "material " + material.getCode() + " is inactive");
            }
            return material;
        }

        /** The godown must be in the document's plant. */
        public StoreLocation location(Long id, String at) {
            StoreLocation location = locations.get(id);
            if (location == null || !location.getPlant().getId().equals(plant.getId())) {
                throw new BusinessException(at + "choose a godown of plant " + plant.getCode());
            }
            if (!location.isActive() && !savedLocations.contains(location.getId())) {
                throw new BusinessException(at + "godown " + location.getCode() + " is inactive");
            }
            return location;
        }
    }

    /** 10.500 KG is fine (3 decimals allowed), 10.5 BAG is not (0 decimals). */
    public static void requireDecimals(BigDecimal quantity, UnitOfMeasure unit, String at) {
        if (quantity.stripTrailingZeros().scale() > unit.getDecimals()) {
            throw new BusinessException(at + "quantity in " + unit.getCode() + " can have at most " + unit.getDecimals()
                    + " decimal places");
        }
    }
}
