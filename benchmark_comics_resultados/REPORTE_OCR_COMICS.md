# Benchmark de OCR en Comics y Manga (Velocidad + Exactitud %)

Todas las pruebas usan **RT-DETR INT8** para aislar y ordenar globos, y miden velocidad + **% de palabras correctas (`1 - WER`)** y **% de caracteres correctos (`1 - CER`)** contra ground truth.

## Resumen Global: Velocidad + Exactitud (%)

| Configuracion OCR | Peso | Promedio OCR | Aceleracion | Palabras OK (EN/ES) | Caracteres OK (EN/ES) | Exactitud JP (Horiz+Vert) |
|---|---:|---:|---:|---:|---:|---:|
| 1. Actual (por globo, latin_v5) | 7.5 MB | **18402 ms** | **1.0x** | **76.5%** | 86.9% | 0.0% |
| 2. 1-Pasada + latin_PP-OCRv5 | 7.5 MB | **1882 ms** | **9.8x** | **89.4%** | 93.0% | 0.0% |
| 3. 1-Pasada + en_PP-OCRv5 | 7.5 MB | **1881 ms** | **9.8x** | **84.1%** | 91.7% | 0.0% |
| 4. 1-Pasada + PP-OCRv5_server_rec (EN/ES/JP) | 80.6 MB | **2695 ms** | **6.8x** | **68.8%** | 89.9% | 69.8% |
| 5. 1-Pasada + PP-OCRv5_server_det+rec | 164.5 MB | **6570 ms** | **2.8x** | **73.7%** | 88.6% | 62.8% |

## Invincible p.3 (Inglés Cómic Color)
- RT-DETR INT8: **1260 ms**, **20 globos** (`LTR`)

| Configuracion OCR | Tiempo OCR | Palabras OK (%) | Caracteres OK (%) | Globos | Muestra |
|---|---:|---:|---:|---:|---|
| 1. Actual (por globo, latin_v5) | **36744 ms** | **68.7%** | 78.3% | 19/20 | L I'VE BEEN PRETTY NERVOUS ABOUT THIS. A / YOU HAVE NO IPEA HOW GOOP IT FEELS TO FINALLY GET THAT OFF MY CHEST. I'M SO HAPPY YOU'RE TAKING T |
| 2. 1-Pasada + latin_PP-OCRv5 | **3066 ms** | **75.1%** | 80.2% | 18/20 | I'VE BEEN PRETTY NERVOUS ABOUT THIS. / YOU HAVE NO IPEA HOW GOOP IT FEELS TO FINALLY GET THAT OFF MY CHEST. I'M SO HAPPY YOU'RE TAKING THIS  |
| 3. 1-Pasada + en_PP-OCRv5 | **3029 ms** | **78.6%** | 80.9% | 18/20 | I'VE BEEN PRETTY NERVOUS ABOUT THIS. / YOU HAVE NO IDEA HOW GOOD IT FEELS TO FINALLY GET THAT OFF MY CHEST. I'M SO HAPPY YOU'RE TAKING THIS  |
| 4. 1-Pasada + PP-OCRv5_server_rec (EN/ES/JP) | **4992 ms** | **57.2%** | 78.3% | 18/20 | I'VE BEEN PRETTY NERVOUS ABOUT THIS. / YOU HAVE NO IPEA HOW GOOD IT FEELS TOFINALLY GET THAT OFFMYCHEST.I'M SO HAPPY YOU'RE TAKING THIS SO W |
| 5. 1-Pasada + PP-OCRv5_server_det+rec | **9701 ms** | **73.1%** | 80.5% | 18/20 | I'VE BEEN PRETTY NERVOUS ABOUT THIS. / YOU HAVE NO IDEA HOW GOOD IT FEELS TO FINALLY GET THAT OFF MY CHEST.I'M SO HAPPY YOU'RE TAKING THIS S |

## Witch Hat Atelier p.4 (Inglés Manga B&N)
- RT-DETR INT8: **386 ms**, **9 globos** (`RTL`)

| Configuracion OCR | Tiempo OCR | Palabras OK (%) | Caracteres OK (%) | Globos | Muestra |
|---|---:|---:|---:|---:|---|
| 1. Actual (por globo, latin_v5) | **14273 ms** | **82.0%** | 93.5% | 9/9 | OUTSIDE OF THE ORDER, I AM ONE OF THE WISE, BETTER KNOWN AS THE WISE IN PRINCIPLES. / I DON'T BELIEVE WE’VE EVER HAD THE PLEASURE OF MEETING |
| 2. 1-Pasada + latin_PP-OCRv5 | **1641 ms** | **98.4%** | 99.7% | 8/9 | OUTSIDE OF THE ORDER, I AM ONE OF THE WISE, BETTER KNOWN AS THE WISE IN PRINCIPLES. / I DON'T BELIEVE WE’VE EVER HAD THE PLEASURE OF MEETING |
| 3. 1-Pasada + en_PP-OCRv5 | **1592 ms** | **100.0%** | 100.0% | 8/9 | OUTSIDE OF THE ORDER, I AM ONE OF THE WISE, BETTER KNOWN AS THE WISE IN PRINCIPLES. / I DON'T BELIEVE WE'VE EVER HAD THE PLEASURE OF MEETING |
| 4. 1-Pasada + PP-OCRv5_server_rec (EN/ES/JP) | **2289 ms** | **75.4%** | 97.2% | 8/9 | OUTSIDEOFTHE ORDER,IAMONE OF THE WISE, BETTERKNOWN AS THE WISE IN PRINCIPLES. / I DON'T BELIEVEWE'VE EYER HAD THE PLEASURE OF MEETING,HAVE W |
| 5. 1-Pasada + PP-OCRv5_server_det+rec | **5864 ms** | **77.0%** | 97.5% | 9/9 | OUTSIDE OF THE ORDER, I AM ONE OF THE WISE, BETTERKNOWN AS THE WISE IN PRINCIPLES. / I DON'T BELIEVE WE'VE EVERHADTHE PLEASUREOF MEETING,HAV |

## Prueba Cómic Español (ALL CAPS + ¿¡ñáéíóú)
- RT-DETR INT8: **338 ms**, **4 globos** (`LTR`)

| Configuracion OCR | Tiempo OCR | Palabras OK (%) | Caracteres OK (%) | Globos | Muestra |
|---|---:|---:|---:|---:|---|
| 1. Actual (por globo, latin_v5) | **13851 ms** | **78.9%** | 88.8% | 4/4 | / ¡NO PUEDO CREER I QUE HAYAS VENIDO NIÑOL HASTA AQUÍ, (cid:) / 7 S ¿CREÍSTE QUE ME QUEDARÍA QUIETO VIENDO CÓMO CAÍA? |
| 2. 1-Pasada + latin_PP-OCRv5 | **1751 ms** | **94.7%** | 99.0% | 4/4 | ¡NO PUEDO CREER QUE HAYAS VENIDO HASTA AQUÍ, NIÑΩL / ¿CREÍSTE QUE ME QUEDARÍA QUIETO VIENDO CÓMO CAÍA? |
| 3. 1-Pasada + en_PP-OCRv5 | **1800 ms** | **73.7%** | 94.2% | 4/4 | iNO PUEDO CREER QUE HAYAS VENIDO HASTA AQUI, NINOI / ECREISTE QUE ME QUEDARIA QUIETO VIENDO CÓMO CAIA? |
| 4. 1-Pasada + PP-OCRv5_server_rec (EN/ES/JP) | **2018 ms** | **73.7%** | 94.2% | 4/4 | iNO PUEDO CREER QUE HAYAS VENIDO HASTA AQUí, nINQI / iCREiSTE QUE ME QUEDARÍA QUIETO VIENDO CóMO CAiA? |
| 5. 1-Pasada + PP-OCRv5_server_det+rec | **5664 ms** | **71.1%** | 87.9% | 4/4 | iNO PUEDO CREER QUE HAYAS VENIDO HASTA AQuí, NINQI / &CREÍSTE QUE ME QUEDARA QUIETO VIENDO cóMO CAA? |

## Prueba Manga Japonés (Horizontal + Vertical)
- RT-DETR INT8: **350 ms**, **4 globos** (`RTL`)

| Configuracion OCR | Tiempo OCR | Palabras OK (%) | Caracteres OK (%) | Globos | Muestra |
|---|---:|---:|---:|---:|---|
| 1. Actual (por globo, latin_v5) | **8741 ms** | **0.0%** | 0.0% | 4/4 | - 1 > C ■ E 7 ~ < ht$ ? C / , ( o ht – O − |
| 2. 1-Pasada + latin_PP-OCRv5 | **1071 ms** | **0.0%** | 0.0% | 4/4 | ! ^<h ? / ! |
| 3. 1-Pasada + en_PP-OCRv5 | **1102 ms** | **0.0%** | 0.0% | 4/4 | #! EZNFF<htE? / ! |
| 4. 1-Pasada + PP-OCRv5_server_rec (EN/ES/JP) | **1480 ms** | **69.8%** | 69.8% | 4/4 | おい、待てよ! どこへ行くんだ？ / 絶対に諦めない。 俺が勝つんだ! |
| 5. 1-Pasada + PP-OCRv5_server_det+rec | **5050 ms** | **62.8%** | 62.8% | 4/4 | おい、待てよ！ どこへ行くんだ? / 絶対に諦めない。 俺が勝つんだ! |
