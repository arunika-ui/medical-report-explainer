"""Builds src/data/foods.json from the USDA FoodData Central SR Legacy dataset (public domain).

Download https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip,
unzip it, then run:  python scripts/build_foods.py path/to/FoodData_Central_sr_legacy_food_csv_2018-04
"""
import json, sys
import pandas as pd

FOODS = [
    ('spinach', 'Spinach (palak), cooked', 'Spinach, cooked, boiled, drained, without salt', 'vegan', 90, '1/2 cup cooked'),
    ('drumstick', 'Drumstick leaves (moringa)', 'Drumstick leaves, raw', 'vegan', 20, '1/2 cup leaves'),
    ('lentil', 'Lentils (masoor / dal), cooked', 'Lentils, mature seeds, cooked, boiled, without salt', 'vegan', 100, '1 bowl (1/2 cup)'),
    ('chickpea', 'Chickpeas (chana), cooked', 'Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt', 'vegan', 100, '1 bowl (1/2 cup)'),
    ('rajma', 'Kidney beans (rajma), cooked', 'Beans, kidney, all types, mature seeds, cooked, boiled, without salt', 'vegan', 100, '1 bowl (1/2 cup)'),
    ('moong', 'Sprouted moong, cooked', 'Mung beans, mature seeds, sprouted, cooked, boiled, drained, without salt', 'vegan', 100, '1 bowl'),
    ('soy', 'Soybeans, cooked', 'Soybeans, mature cooked, boiled, without salt', 'vegan', 90, '1/2 cup'),
    ('tofu', 'Tofu (calcium set)', 'Tofu, raw, firm, prepared with calcium sulfate', 'vegan', 100, '100 g'),
    ('pumpkinseed', 'Pumpkin seeds', 'Seeds, pumpkin and squash seed kernels, dried', 'vegan', 28, '2 tablespoons'),
    ('sesame', 'Sesame seeds (til)', 'Seeds, sesame seeds, whole, dried', 'vegan', 15, '1 tablespoon'),
    ('flax', 'Flaxseed (alsi)', 'Seeds, flaxseed', 'vegan', 10, '1 tablespoon'),
    ('almond', 'Almonds', 'Nuts, almonds', 'vegan', 28, 'a handful (about 23)'),
    ('walnut', 'Walnuts', 'Nuts, walnuts, english', 'vegan', 28, 'a handful'),
    ('peanut', 'Peanuts', 'Peanuts, all types, raw', 'vegan', 28, 'a handful'),
    ('dates', 'Dates (khajur)', 'Dates, medjool', 'vegan', 48, '2 dates'),
    ('raisin', 'Raisins (kishmish)', "Raisins, dark, seedless (Includes foods for USDA's Food Distribution Program)", 'vegan', 40, '1/4 cup'),
    ('apricot', 'Dried apricots', 'Apricots, dried, sulfured, uncooked', 'vegan', 35, '5 pieces'),
    ('amaranth', 'Amaranth (rajgira), cooked', 'Amaranth grain, cooked', 'vegan', 120, '1/2 cup'),
    ('ragi', 'Millet flour (bajra / ragi type)', 'Millet flour', 'vegan', 60, "1 roti's worth (60 g flour)"),
    ('oats', 'Oats (plain)', 'Cereals, oats, regular and quick, not fortified, dry', 'vegan', 40, '1/2 cup dry'),
    ('wheat', 'Whole wheat flour (atta)', "Wheat flour, whole-grain (Includes foods for USDA's Food Distribution Program)", 'vegan', 60, "2 rotis' worth"),
    ('brownrice', 'Brown rice, cooked', "Rice, brown, long-grain, cooked (Includes foods for USDA's Food Distribution Program)", 'vegan', 150, '1 cup'),
    ('whiterice', 'White rice, cooked', 'Rice, white, long-grain, regular, enriched, cooked', 'vegan', 150, '1 cup'),
    ('quinoa', 'Quinoa, cooked', 'Quinoa, cooked', 'vegan', 90, '1/2 cup'),
    ('beetroot', 'Beetroot', 'Beets, raw', 'vegan', 70, '1/2 cup'),
    ('broccoli', 'Broccoli', 'Broccoli, raw', 'vegan', 90, '1 cup'),
    ('peas', 'Green peas, cooked', 'Peas, green, frozen, cooked, boiled, drained, without salt', 'vegan', 80, '1/2 cup'),
    ('cauliflower', 'Cauliflower', 'Cauliflower, raw', 'vegan', 100, '1 cup'),
    ('sweetpotato', 'Sweet potato (shakarkandi), baked', 'Sweet potato, cooked, baked in skin, flesh, without salt', 'vegan', 115, '1 medium'),
    ('mushroom_uv', 'Mushrooms exposed to sunlight/UV', 'Mushrooms, portabella, exposed to ultraviolet light, raw', 'vegan', 85, '1 cup'),
    ('mushroom', 'Mushrooms (regular)', 'Mushrooms, white, raw', 'vegan', 70, '1 cup'),
    ('orange', 'Orange', 'Oranges, raw, all commercial varieties', 'vegan', 130, '1 medium'),
    ('guava', 'Guava (amrood)', 'Guavas, common, raw', 'vegan', 55, '1 guava'),
    ('amla', 'Gooseberry (amla-type)', 'Gooseberries, raw', 'vegan', 75, '1/2 cup'),
    ('lemon', 'Lemon (nimbu)', 'Lemons, raw, without peel', 'vegan', 30, 'juice of 1/2 lemon'),
    ('kiwi', 'Kiwi', 'Kiwifruit, green, raw', 'vegan', 70, '1 kiwi'),
    ('tomato', 'Tomato', 'Tomatoes, red, ripe, raw, year round average', 'vegan', 120, '1 medium'),
    ('capsicum', 'Red capsicum', 'Peppers, sweet, red, raw', 'vegan', 75, '1/2 cup'),
    ('papaya', 'Papaya', 'Papayas, raw', 'vegan', 145, '1 cup'),
    ('banana', 'Banana', 'Bananas, raw', 'vegan', 118, '1 medium'),
    ('apple', 'Apple', "Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)", 'vegan', 180, '1 medium'),
    ('pomegranate', 'Pomegranate (anar)', 'Pomegranates, raw', 'vegan', 87, '1/2 cup seeds'),
    ('avocado', 'Avocado', 'Avocados, raw, all commercial varieties', 'vegan', 50, '1/3 avocado'),
    ('soymilk', 'Soy milk (fortified)', 'Soymilk, original and vanilla, with added calcium, vitamins A and D', 'vegan', 240, '1 glass'),
    ('cornflakes', 'Fortified breakfast cereal', 'Cereals ready-to-eat, RALSTON Corn Flakes', 'vegan', 28, '1 cup'),
    ('yeast', 'Dry yeast', "Leavening agents, yeast, baker's, active dry", 'vegan', 7, '1 teaspoon'),
    ('molasses', 'Molasses (similar to jaggery / gud)', 'Molasses', 'vegan', 20, '1 tablespoon'),
    ('fenugreek', 'Fenugreek seeds (methi dana)', 'Spices, fenugreek seed', 'vegan', 11, '1 tablespoon'),
    ('olive_oil', 'Olive oil', 'Oil, olive, salad or cooking', 'vegan', 14, '1 tablespoon'),
    ('milk', 'Milk (whole, vitamin D added)', 'Milk, whole, 3.25% milkfat, with added vitamin D', 'veg', 240, '1 glass'),
    ('curd', 'Curd / yogurt (dahi)', 'Yogurt, plain, whole milk', 'veg', 245, '1 cup'),
    ('paneer', 'Paneer (fresh cheese; ricotta values)', 'Cheese, ricotta, whole milk', 'veg', 100, '100 g'),
    ('cheese', 'Cheese (cheddar)', "Cheese, cheddar (Includes foods for USDA's Food Distribution Program)", 'veg', 28, '1 slice'),
    ('ghee', 'Ghee', 'Butter oil, anhydrous', 'veg', 14, '1 tablespoon'),
    ('egg', 'Egg, boiled', 'Egg, whole, cooked, hard-boiled', 'egg', 100, '2 eggs'),
    ('chicken', 'Chicken breast, cooked', 'Chicken, broilers or fryers, breast, meat only, cooked, roasted', 'nonveg', 100, '100 g'),
    ('mutton', 'Mutton / lamb, cooked', 'Lamb, leg, shank half, separable lean only, trimmed to 1/4" fat, choice, cooked, roasted', 'nonveg', 100, '100 g'),
    ('liver', 'Chicken liver, cooked', 'Chicken, liver, all classes, cooked, simmered', 'nonveg', 75, '75 g'),
    ('salmon', 'Salmon, cooked', 'Fish, salmon, Atlantic, farmed, cooked, dry heat', 'nonveg', 100, '100 g'),
    ('sardine', 'Sardines (canned, with bones)', 'Fish, sardine, Atlantic, canned in oil, drained solids with bone', 'nonveg', 85, '85 g'),
    ('mackerel', 'Mackerel (bangda), cooked', 'Fish, mackerel, Atlantic, cooked, dry heat', 'nonveg', 100, '100 g'),
    ('rohu', 'Carp (rohu-type), cooked', 'Fish, carp, cooked, dry heat', 'nonveg', 100, '100 g'),
    ('tuna', 'Tuna (canned in water)', "Fish, tuna, light, canned in water, drained solids (Includes foods for USDA's Food Distribution Program)", 'nonveg', 85, '85 g'),
    ('prawn', 'Prawns, cooked', 'Crustaceans, shrimp, mixed species, cooked, moist heat (may contain additives to retain moisture)', 'nonveg', 85, '85 g'),
    ('cola', 'Cola (soft drink)', 'Beverages, carbonated, cola, regular', 'vegan', 355, '1 can'),
]

NUTRIENTS = {1089: "iron_mg", 1178: "b12_ug", 1110: "vitd_iu", 1087: "calcium_mg", 1190: "folate_ug", 1162: "vitc_mg",
             1079: "fiber_g", 1003: "protein_g", 1258: "satfat_g", 2000: "sugar_g", 1008: "kcal"}
KEYS = ['id', 'name', 'diet', 'serving', 'grams', 'iron_mg', 'b12_ug', 'vitd_iu', 'calcium_mg', 'folate_ug', 'vitc_mg', 'fiber_g', 'protein_g', 'satfat_g', 'sugar_g', 'kcal', 'fdc_id', 'usda']

def main(folder):
    food = pd.read_csv(f"{folder}/food.csv")
    fn = pd.read_csv(f"{folder}/food_nutrient.csv", usecols=["fdc_id", "nutrient_id", "amount"])
    fn = fn[fn.nutrient_id.isin(NUTRIENTS)]
    rows = []
    for key, name, desc, diet, grams, label in FOODS:
        fid = int(food[food.description == desc].fdc_id.iloc[0])
        per = {NUTRIENTS[n]: round(float(a) * grams / 100, 2) for n, a in zip(fn[fn.fdc_id == fid].nutrient_id, fn[fn.fdc_id == fid].amount)}
        row = {"id": key, "name": name, "diet": diet, "serving": label, "grams": grams, "fdc_id": fid, "usda": desc}
        row.update({v: per.get(v, 0) for v in NUTRIENTS.values()})
        rows.append({k: row[k] for k in KEYS})
    data = {"source": "USDA FoodData Central, SR Legacy (April 2018), public domain (CC0). https://fdc.nal.usda.gov",
            "note": "Nutrient amounts are per serving (grams shown). Indian names are approximate matches to the USDA foods.",
            "foods": rows}
    with open("src/data/foods.json", "w") as f:
        f.write(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
    print(len(rows), "foods written")

if __name__ == "__main__":
    main(sys.argv[1])
