# Streets: rules a program can check

**[n]** opened. **[n\*]** snippet only. **mine** = my choice. **?** unverified.

## Facts by city

**Barcelona**
- Eixample block 113.3 m, street 20 m, pavement 5 m a side, tree every 8 m, 45° corner cut of 15 m [1]. (Also says 20 m.) At 15 m, facing corners are 43 m apart.
- Green axis squares about 2,000 m² [2\*].
- Gràcia: seven squares, 1,390 to 2,210 m², 150 to 284 m to the nearest (my OpenStreetMap measure [3]).

**Paris**
- 1884 cornice height by street width: under 7.8 m: 12 m; to 9.74: 15; to 20: 18; over 20: 20 [4].
- One tree row over 26 m, two from 36 m; 5 m from houses, 1.5 m from kerb [5]. Spacing ?
- Avenue de l'Opéra: 698 m, 30 m wide, closed by the Opéra, treeless to show it [6].
- Terraces: one third of pavement, at most half; 1.6 m clear [7].
- Passages 29 to 360 m long [8]; one long one 3.9 m wide [9\*].
- Street length before a bend, corner cafés, Barcelona passages ?

**Tokyo**
- A road is 4 m; older narrow lanes rebuild 2 m back from the centreline [10].
- Setagaya detached house plot averages 143.6 m² [11].
- Musashi-Koyama roofed shopping street: about 800 m [12]. Width ?
- 22 students preferred lanes 3 to 4 m wide to 5 to 6 m; three of four favourites ran 100 m+ in view, with shops [13].
- Over half of junctions are T or Y [14\*]. Plants at doors ?

**Copenhagen and Berlin**
- Berlin pavement at least 3.2 m, 2.2 m clear; edge strips in small mosaic setts, outer strip at least 0.5 m [15].
- Berlin middle band: granite slabs, usually 1 m [16].
- Danish one-way cycle track 2.2 m; kerb 7 to 12 cm to road, 5 to 9 cm to pavement [17].
- Strøget: 1.1 km, 10 to 12 m wide [18].
- At least 10 doors per 100 m [19].
- Old Berlin courtyard minimum 5.34 × 5.34 m [20\*]. Corner shops, tree spacing ?

**Istanbul**
- 1864 bay window rule: at most 2/3 of the facade length, about 3 m between neighbouring bays; the 1848 minimum of 3.75 m above ground stayed [21].
- Cats: bowls and tiny cat houses on streets [22].
- Camondo stairs are curved [23].
- Bend angles, slopes, tea tables, water glimpses ?

**Rio**
- Vila Isabel pavements spell song scores in stone [24].
- Copacabana: wave pattern [25]. Module size ?
- Selarón: 215 steps, about 125 m [26]. Width ?
- Corner bars, beach, shade trees ?

## What people prefer

- Boston GPS walks [27], per standard deviation, on detours people choose: sinuosity +6.2%, visual enclosure +1.9%, facade complexity -1.9%. Explains only 5%.
- New York, 588 blocks [28\*]: windows, active frontage and street furniture go with more walkers; enclosure did not.
- No effect sizes found for sightlines, vistas, height/width.

## Wind and snow

- Edmonton: street pattern that impedes prevailing wind, small blocks, mid-block paths, varied heights [29].
- Bangkok simulation: along the wind, long canyons ran up to twice as fast as short ones [30].
- Wind or snow at bends: no solid measurement found.

## Rules

| # | Rule | Number | From | Test on the map |
|---|---|---|---|---|
|1|Cornice by width|6 m: 12; 12 to 18: 18; 23, 32: 20 m|[4]|eaves ≤ limit|
|2|Sightline cap|lane 70, street 120, shops 200 m|mine|cast rays along centreline to first wall|
|3|Every view ends on something|100% of lane, street, shops ends|[6], mine|ray hits facade, tree clump, water or landmark|
|4|Gentle bends|length/chord 1.02 to 1.10 (lane, street)|[27], range mine|per named street|
|5|T junctions|≥ 50% inside neighbourhoods; no dead ends|[14\*], design|count node arms|
|6|Cut corners|6 m face where shop or tram streets meet, door in it|scaled from [1], mine|corner edge length, door|
|7|Pocket squares|1,400 to 2,200 m², 150 to 300 m apart, side < 70 m|[3], design|area, nearest neighbour|
|8|Passages|blocks over 70 m get one, 3 to 4 m wide|[8], [9\*], mine|path crosses block|
|9|Pavement|≥ 3.2 m, 2.2 clear; terrace ≤ 1/2, ≥ 1.6 clear; lanes shared|[15], [7]|strip widths in `streets.json`|
|10|Trees on 18, 23, 32 m|every 8 m; 5 m from walls if room|[1], [5]|gaps 6 to 10 m, offsets|
|11|Doors|≥ 10 per 100 m, shops ≥ 15|[19], mine|count per frontage|
|12|Bike tracks|2.2 m, kerbs 7 to 12 and 5 to 9 cm|[17]|strip data|
|13|Bay windows, lanes and streets|≤ 2/3 of facade, ≥ 3 m between, underside ≥ 3.75 m|[21]|per facade|
|14|Own paving|one pattern id per town; beaches get waves|[24], [25]|id present, no two towns alike|
|15|Break the wind|straight run within 30° of winter wind ≤ 120 m, else jog ≥ half width or tree screen|[29], [30], numbers mine|bearing and run length|

Get Ottawa's winter wind bearing (?) before coding rule 15. The 30° angle is [31\*].

## Clashes

- **Long view vs short sightline.** Landmark views only on avenue, tram and quay, with no central trees.
- **Bends vs straight trams and bikes.** Bend lanes and streets. Keep 18, 23, 32 m straight or in long curves (radius ≥ 150 m, mine).
- **Short sightline vs 100 m views [13].** Shop streets get depth, home lanes surprise.
- **Wind vs vista.** Wind wins below 23 m. Wide streets keep vistas, add trees and arcades.
- **Height vs sun.** Rule 1 is a ceiling; step down the south side (mine).

| Street kind | Gets | Skips |
|---|---|---|
|lane 6|2, 3, 4, 5, 13|vistas, kerbs|
|street 12|2, 3, 4, 5, 9, 11, 13|long views|
|shops 14|2, 3, 6, 9, 11, roofed at stations|trams|
|bikes 18|10, 12, long curves|terraces over tracks|
|tram 23, avenue 32|1, 10, landmark vista, 6|bends|

## Sources

1. https://en.wikipedia.org/wiki/Cerd%C3%A0_Plan
2. https://ajuntament.barcelona.cat/superilles/en/node/184
3. https://www.openstreetmap.org (Overpass query, Gràcia squares)
4. https://fr.wikipedia.org/wiki/R%C3%A8glements_d%27urbanisme_de_Paris
5. https://www.napoleon.org/histoire-des-2-empires/articles/jean-charles-adolphe-alphand-le-jardinier-de-paris/
6. https://en.wikipedia.org/wiki/Avenue_de_l%27Op%C3%A9ra
7. https://dematpr.apps.paris.fr/dematpr/doc/Reglement_Etalages_Terrasses.pdf
8. https://en.wikipedia.org/wiki/Covered_passages_of_Paris
9. https://fr.geneawiki.com/wiki/Passages_couverts_de_Paris
10. https://www.city.fujisawa.kanagawa.jp/documents/12097/2koudouro.pdf
11. https://www.city.setagaya.lg.jp/documents/3683/r3_2.pdf
12. https://www.gltjp.com/en/directory/item/11038/
13. https://www.cst.nihon-u.ac.jp/research/gakujutu/60/pdf/F2-43.pdf
14. https://cir.nii.ac.jp/crid/1390282679311693824?lang=en
15. https://www.berlin.de/sen/uvk/_assets/verkehr/service/rechtsvorschriften/bautechnik/av_geh-und_radwege-2023.pdf
16. https://www.berliner-mieterverein.de/magazin/online/mm0513/berliner-gehwegpflaster-buergersteige-und-pflasterung-051322.htm
17. https://cyclingsolutions.info/one-way-cycle-tracks/
18. https://en.wikipedia.org/wiki/Str%C3%B8get
19. https://thecityateyelevel.com/stories/close-encounters-with-buildings/
20. https://www.berliner-mieterverein.de/magazin/online/mm0912/091212.htm
21. https://dergipark.org.tr/en/download/article-file/344794
22. https://en.wikipedia.org/wiki/Feral_cats_in_Istanbul
23. https://en.wikipedia.org/wiki/Camondo_Stairs
24. https://diariodorio.com/prefeitura-inicia-obras-em-calcadas-historicas-do-centro-e-nas-calcadas-musicais-de-vila-isabel/
25. https://en.wikipedia.org/wiki/Portuguese_pavement
26. https://en.wikipedia.org/wiki/Escadaria_Selar%C3%B3n
27. https://senseable.mit.edu/papers/pdf/20201112_Salazar-etal_DesirableStreets_CEUS.pdf
28. https://research.monash.edu/en/publications/streetscape-features-related-to-pedestrian-activity/
29. https://www.auamq.qc.ca/wp-content/uploads/ressource/autre-nouvelle/WinterCityGuidelineDocV9%20-%20161124.pdf
30. https://iopscience.iop.org/article/10.1088/1757-899X/690/1/012006/pdf
31. https://www.mdpi.com/1996-1073/13/11/2745
