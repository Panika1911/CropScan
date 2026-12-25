"""Region based soil advisory: (main soil, what to do). General guidance; a soil test is always better."""

SOIL_BY_REGION = {
    "Andhra Pradesh": ("Red sandy loam, with black soil and coastal alluvium", "Red soils drain fast and are low in nitrogen and organic matter. Add compost and irrigate lightly but often."),
    "Arunachal Pradesh": ("Acidic hill and forest soil", "Lime if the soil test shows strong acidity. Use terraces and cover crops to stop erosion."),
    "Assam": ("Acidic alluvial soil", "Lime very acidic fields and open drainage channels before the monsoon."),
    "Bihar": ("Fertile alluvial soil", "Good natural fertility. Check zinc and organic carbon, and drain low fields quickly."),
    "Chhattisgarh": ("Red and yellow soil", "Often acidic and low in phosphorus. Add organic manure and store rainwater."),
    "Delhi": ("Alluvial soil, saline in places", "Check salinity. Use gypsum on sodic patches only after a soil test."),
    "Goa": ("Lateritic soil", "Acidic and quickly leached by rain. Split fertiliser into small doses and mulch heavily."),
    "Gujarat": ("Black soil, with sandy and saline coastal areas", "Black soil holds water, so avoid overwatering. Watch salinity near the coast."),
    "Haryana": ("Alluvial to sandy loam soil", "Often alkaline and low in zinc. Add organic matter and irrigate by crop stage."),
    "Himachal Pradesh": ("Brown hill soil", "Usually slightly acidic, which suits apple. Protect slopes with grass cover."),
    "Jammu and Kashmir": ("Karewa and alluvial valley soil", "Good for apple. Keep orchard drainage open and add organic matter."),
    "Jharkhand": ("Red and lateritic soil", "Acidic and low in phosphorus. Lime after testing and add farmyard manure."),
    "Karnataka": ("Red loam in the south, black soil in the north", "Red soils need organic matter and frequent light watering. Black soils need good drainage."),
    "Kerala": ("Lateritic, acidic soil", "Lime after testing, split fertiliser doses and mulch to slow leaching."),
    "Madhya Pradesh": ("Medium to deep black soil", "Holds moisture well but cracks when dry. Use broad beds and furrows for drainage."),
    "Maharashtra": ("Black cotton (regur) soil", "Avoid waterlogging. Use drip irrigation and check zinc and iron."),
    "Manipur": ("Acidic red hill soil", "Lime after testing and use contour planting on slopes."),
    "Meghalaya": ("Acidic red loam", "Strong leaching in heavy rain. Lime, mulch and split fertiliser."),
    "Mizoram": ("Acidic hill loam", "Use terraces and legume cover crops to hold soil."),
    "Nagaland": ("Acidic forest soil", "Rich in organic matter but acidic. Lime in small steps after testing."),
    "Odisha": ("Red, lateritic and coastal alluvial soil", "Lime acidic uplands and drain coastal fields."),
    "Punjab": ("Alluvial loam", "Often alkaline and low in organic carbon. Return crop residue to the soil instead of burning it."),
    "Rajasthan": ("Sandy, arid soil", "Low water holding. Use drip irrigation, mulch and plenty of compost. Check salinity."),
    "Sikkim": ("Acidic mountain loam", "Maintain terraces and use compost, which suits the state's organic farming."),
    "Tamil Nadu": ("Red loam, black soil and coastal alluvium", "Add organic matter to red soils and watch salinity near the coast."),
    "Telangana": ("Red sandy loam (chalka) and black soil", "Red soils dry quickly. Mulch and use drip irrigation."),
    "Tripura": ("Acidic red loam", "Lime after testing and keep drains open in the monsoon."),
    "Uttar Pradesh": ("Deep alluvial soil", "Fertile, but check zinc, sulphur and organic carbon."),
    "Uttarakhand": ("Hill and Terai alluvial soil", "Protect slopes from erosion and drain the wet Terai fields."),
    "West Bengal": ("Alluvial soil, with red laterite in the west", "Drain low fields. Lime the acidic western uplands after testing."),
    "Puducherry": ("Coastal alluvium and red soil", "Check salinity and add organic matter."),
    "California (US)": ("Loam and clay loam", "Watch salt build-up from irrigation and keep organic matter up."),
    "Other": ("Unknown soil type", "Get a soil test for pH, organic carbon and nutrients. Most vegetables grow well at about pH 6 to 7."),
}


def soil_for(region):
    region = region if region in SOIL_BY_REGION else "Other"
    soil, advice = SOIL_BY_REGION[region]
    return {"region": region, "soil": soil, "advice": advice}
