#!/usr/bin/env node
/**
 * CHAP.CO.KE — download real product photos for the seeded catalogue.
 *
 * Every image is a genuine product photo/rendering taken from a Kenyan online retailer:
 *   - PhonePlace Kenya (phoneplacekenya.com) — phones, tablets, audio, wearables, gaming, MacBooks, accessories
 *   - Avechi Kenya (avechi.co.ke) — monitors, Logitech peripherals, Xbox
 *   - Jumia Kenya (jumia.co.ke) — TVs, appliances, printers, smart home, fashion, fitness, beauty
 *   - plus specialist Kenyan shops (Kicks Kenya, Toppline, Bruhm Kenya, Buytec, Scartek, Trewrld, ...)
 *
 * Output: public/products/real/<slug>.jpg  (square-ish JPEG, max 1000px, white background)
 *         public/products/real/manifest.json
 *         public/products/real/CREDITS.md
 *
 * Usage:
 *   node scripts/fetch-real-product-images.mjs            # fetch anything missing, rebuild manifest
 *   node scripts/fetch-real-product-images.mjs --force    # re-download everything
 *   node scripts/fetch-real-product-images.mjs --only nike-air-force-1-07-white,jbl-go-4-speaker
 *   node scripts/fetch-real-product-images.mjs --list     # print the source list
 *
 * Requires curl (used for downloads; Node fetch is the fallback) and sharp (bundled with Next.js)
 * for JPEG conversion. Without sharp the original file is saved unchanged.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "public", "products", "real");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const MAX_PX = 1000;
const JPEG_QUALITY = 86;

/** @type {{slug:string,name:string,site:string,product:string,page:string,url:string,note?:string}[]} */
const SOURCES = [
  {"slug":"samsung-galaxy-a55-5g","name":"Samsung Galaxy A55 5G","site":"PhonePlace Kenya","product":"Samsung Galaxy A55 5G","page":"https://www.phoneplacekenya.com/product/samsung-galaxy-a55-5g/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2023/06/Samsung-Galaxy-A55-5G-a.jpg"},
  {"slug":"infinix-hot-50-pro","name":"Infinix Hot 50 Pro 4G 256GB","site":"PhonePlace Kenya","product":"Infinix Hot 50 Pro 4G","page":"https://www.phoneplacekenya.com/product/infinix-hot-50-pro-4g/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2024/08/Infinix-Hot-50-Pro-4G-a-1.jpg"},
  {"slug":"xiaomi-redmi-note-14","name":"Xiaomi Redmi Note 14 256GB/8GB","site":"PhonePlace Kenya","product":"Redmi Note 14 4G","page":"https://www.phoneplacekenya.com/product/redmi-note-14-4g/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2025/01/Redmi-Note-14-4G.jpg","note":"Redmi Note 14 4G (PhonePlace also lists a 5G hero image)."},
  {"slug":"tecno-camon-30","name":"Tecno Camon 30 256GB/8GB","site":"PhonePlace Kenya","product":"Tecno Camon 30","page":"https://www.phoneplacekenya.com/product/tecno-camon-30/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2024/02/Tecno-Camon-30-1.jpg"},
  {"slug":"samsung-galaxy-tab-a9-plus","name":"Samsung Galaxy Tab A9+ 64GB Wi-Fi","site":"Trewrld Kenya","product":"SAMSUNG Galaxy Tab A9+ Plus wifi","page":"https://trewrld.com/products/samsung-galaxy-tab-a9-plus","url":"https://cdn.shopify.com/s/files/1/0095/5265/8494/files/SAMSUNG_Galaxy_Tab_A9_Plus_wifi_In_Kenya_Trewrld.jpg?v=1733265356","note":"Exact model (Galaxy Tab A9+, Wi-Fi)."},
  {"slug":"oraimo-20w-fast-charger","name":"Oraimo 20W Fast Charger + Type-C Cable","site":"PhonePlace Kenya","product":"Oraimo PowerCube 202 20W Mini Fast Charger","page":"https://www.phoneplacekenya.com/product/oraimo-powercube-202-20w-mini-fast-charger/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2026/09/Oraimo-PowerCube-202-20W-Mini-Fast-Charger.webp","note":"Oraimo PowerCube 202 20W mini fast charger (charger + cable)."},
  {"slug":"anker-powercore-10000","name":"Anker PowerCore 10,000mAh Power Bank","site":"PhonePlace Kenya","product":"Anker PowerCore 10000 mAh Powerbank","page":"https://www.phoneplacekenya.com/product/anker-powercore-10000-mah-powerbank/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2021/11/Anker-PowerCore-10000-mAh-Powerbank.jpg"},
  {"slug":"hp-pavilion-15-i5-12th-gen","name":"HP Pavilion 15 Core i5-1235U","site":"Jumia Kenya","product":"Pavilion 15 Core i5 12th Gen 8GB RAM and 256SSD","page":"https://www.jumia.co.ke/hp-pavilion-15-core-i5-12th-gen-8gb-ram-and-256ssd-325609417.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/71/4906523/1.jpg","note":"HP Pavilion 15 Core i5 12th Gen (new, Jumia listing)."},
  {"slug":"lenovo-ideapad-slim-3-ryzen-5","name":"Lenovo IdeaPad Slim 3 Ryzen 5 7520U","site":"MDT Retail Kenya","product":"Lenovo IdeaPad Slim 3 15AMN8 (82XQ01BGRM) Ryzen 5 7520U","page":"https://mdtretail.co.ke/product/lenovo-ideapad-slim-3-15amn8-laptop-82xq01bgrm","url":"https://mdt-retail-product-images.s3.eu-north-1.amazonaws.com/products/1796075352151-IdeaPad_Slim_3_15AMN8_CT1_06.avif"},
  {"slug":"dell-inspiron-15-i7-13th-gen","name":"Dell Inspiron 15 Core i7-1355U 16GB/512GB","site":"Techstore Kenya","product":"Dell Inspiron 15 3520","page":"https://techstore.co.ke/product/dell-inspiron-15-3520/","url":"https://techstore.co.ke/wp-content/uploads/2026/07/dell-inspiron-15-3520.jpg","note":"Dell Inspiron 15 3520 image from Techstore Kenya (same Inspiron 15 chassis; page lists i3 variant)."},
  {"slug":"apple-macbook-air-m2-13","name":"Apple MacBook Air 13\" M2 8GB/256GB","site":"PhonePlace Kenya","product":"MacBook Air 13-inch M2 chip 2022","page":"https://www.phoneplacekenya.com/product/macbook-air-13-inch-m2-chip-2022/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2023/01/Macbook-Air-2022-M2-chip-a.jpg"},
  {"slug":"hp-24f-238-inch-monitor","name":"HP 24F 23.8\" Full HD IPS Monitor","site":"Avechi Kenya","product":"Hp 24F 24\" Diagonal IPS LED Monitor","page":"https://avechi.co.ke/product/hp-24f-24-fhd-monitor/","url":"https://avechi.co.ke/wp-content/uploads/2022/03/24F.jpg"},
  {"slug":"logitech-mk270-wireless-combo","name":"Logitech MK270 Wireless Keyboard & Mouse Combo","site":"Avechi Kenya","product":"Logitech MK270 Wireless Keyboard And Mouse Combo","page":"https://avechi.co.ke/product/logitech-mk270-wireless-keyboard-and-mouse-combo-2/","url":"https://avechi.co.ke/wp-content/uploads/2023/09/71-tGR8fvhL._AC_UF10001000_QL80_1.jpg"},
  {"slug":"hp-laserjet-m141w-printer","name":"HP LaserJet M141w Wireless Printer","site":"Jumia Kenya","product":"LaserJet MFP M141w Printer (7MD74A)","page":"https://www.jumia.co.ke/hp-laserjet-mfp-m141w-printer-7md74a-328909106.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/60/1909823/1.jpg"},
  {"slug":"anker-usb-c-hub-7-in-1","name":"Anker 7-in-1 USB-C Hub with HDMI","site":"PhonePlace Kenya","product":"Anker PowerExpand 7-in-1 USB C Hub","page":"https://www.phoneplacekenya.com/product/anker-powerexpand-7-in-1-usb-c-hub/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2023/02/Anker-PowerExpand-7-in-1-USB-C-Hub.jpg"},
  {"slug":"hp-15-6-laptop-backpack","name":"HP 15.6\" Everyday Laptop Backpack","site":"Jumia Kenya","product":"HP-Laptop Backpack for Upto 15.6 Inch (39.6 cm) Laptop/Chromebook/Mac bag","page":"https://www.jumia.co.ke/hp-hp-laptop-backpack-for-upto-15.6-inch-39.6-cm-laptopchromebookmac-bag-328448541.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/14/5844823/1.jpg"},
  {"slug":"hisense-43a6k-4k-smart-tv","name":"Hisense 43\" A6K 4K UHD Smart TV","site":"Jumia Kenya","product":"43A6K 43 Inch 4K UHD Smart TV (2YRs WRTY)","page":"https://www.jumia.co.ke/hisense-43a6k-43-inch-4k-uhd-smart-tv-2yrs-wrty-325426390.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/09/3624523/2.jpg"},
  {"slug":"lg-55ur7800-4k-smart-tv","name":"LG 55\" UR7800 4K UHD Smart TV","site":"Jumia Kenya","product":"55UR7800 UHD 4K 55 Inch UR78 Series 4k Ultra HD Sleek slim Design WebOS 24 ThinQ","page":"https://www.jumia.co.ke/lg-55ur7800-uhd-4k-55-inch-ur78-series-4k-ultra-hd-sleek-slim-design-webos-24-thinq-264872578.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/87/5278462/1.jpg"},
  {"slug":"jbl-go-4-speaker","name":"JBL Go 4 Portable Bluetooth Speaker","site":"PhonePlace Kenya","product":"JBL Go 4","page":"https://www.phoneplacekenya.com/product/jbl-go-4/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2024/08/JBL-Go-4.jpg","note":"JBL Go 4 in camouflage colourway."},
  {"slug":"sony-wh-ch720n-headphones","name":"Sony WH-CH720N Wireless Noise-Cancelling Headphones","site":"PhonePlace Kenya","product":"Sony WH-CH720N","page":"https://www.phoneplacekenya.com/product/sony-wh-ch720n/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2023/11/Sony-WH-CH720N-Wireless-Noise-Cancelling-Headphones.jpg"},
  {"slug":"oraimo-freepods-4","name":"Oraimo FreePods 4 ANC Earbuds","site":"PhonePlace Kenya","product":"Oraimo FreePods4","page":"https://www.phoneplacekenya.com/product/oraimo-freepods4/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2023/04/Oraimo-FreePods-4.jpg"},
  {"slug":"anker-soundcore-life-q30","name":"Anker Soundcore Life Q30 Hybrid ANC Headphones","site":"PhonePlace Kenya","product":"Soundcore Q30 ANC","page":"https://www.phoneplacekenya.com/product/soundcore-life-q30-anc/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2022/09/Soundcore-Life-Q30.jpg"},
  {"slug":"lg-190l-double-door-fridge","name":"LG 190L Double-Door Fridge GL-S292RPZX","site":"Smart Hub Kenya","product":"LG GL-C252SLBB 234L Double Door Fridge","page":"https://smarthubkenya.co.ke/product/lg-gl-c252slbb-234l-double-door-fridge","url":"https://smarthubkenya.co.ke/wp-content/uploads/2026/03/LG-GL-C252SLBB-234L-Double-Door-Fridge.jpg","note":"LG GL-C252SLBB 234L double-door fridge (closest LG double-door sold in Kenya; seed's 190L GL-S292RPZX is an India model)."},
  {"slug":"ramtons-6kg-twin-tub-washer","name":"Ramtons 6kg Twin-Tub Washing Machine","site":"Buytec Kenya","product":"Ramtons RW/125 Twin Tub Semi-Automatic 6kg Washer","page":"https://buytec.co.ke/product/ramtons-twin-tub-semi-automatic-6kg-washer-rw-125","url":"https://byt.buytec.co.ke/wp-content/uploads/2023/03/rw-125_1_.jpg","note":"Ramtons RW/125 6kg twin-tub washer (exact model)."},
  {"slug":"bruhm-5-5l-air-fryer","name":"Bruhm 5.5L Digital Air Fryer","site":"Bruhm Kenya","product":"Bruhm 5.7L Air Fryer (BFE-571750B)","page":"https://bruhm.com/ke/cooking/small-appliances/air-fryer/5-7l-air-fryer","url":"https://bruhm.com/images/products/BFE-571750B/BFE-571750B-air-fryer-01.jpg","note":"Bruhm 5.7L digital air fryer (BFE-571750B) from Bruhm's official Kenya catalogue."},
  {"slug":"ramtons-1-7l-electric-kettle","name":"Ramtons 1.7L Cordless Electric Kettle","site":"Jumia Kenya","product":"CORDLESS ELECTRIC KETTLE 1.7 LITERS BLACK- RM/766","page":"https://www.jumia.co.ke/ramtons-cordless-electric-kettle-1.7-liters-black-rm766-314784399.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/99/3487413/1.jpg"},
  {"slug":"mika-2l-blender","name":"Mika 2L Glass Jar Blender with Grinder","site":"Nairobi Home Appliances","product":"Mika Commercial Blender 2L MCBL1151BS","page":"https://nairobihomeappliances.com/product/mika-commercial-blender-2l-silver-black-mcbl1151bs","url":"https://nairobihomeappliances.com/wp-content/uploads/2024/03/MCBL1151BS_With-Fruits.jpeg","note":"Mika Commercial Blender 2L MCBL1151BS."},
  {"slug":"von-hot-and-cold-water-dispenser","name":"Von Hot & Cold Water Dispenser","site":"Jumia Kenya","product":"VADL2211K, 3Tap Water Dispenser with Electric Cooling - Black","page":"https://www.jumia.co.ke/von-vadl2211k-3tap-water-dispenser-with-electric-cooling-black-325438138.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/27/9805623/1.jpg"},
  {"slug":"sunshine-7-piece-cookware-set","name":"Sunshine 7-Piece Non-Stick Cookware Set","site":"iDecorators Kenya","product":"Aluminium Ceramic Non-Stick Cookware Set — 7 Pieces","page":"https://idecoratorkenya.com/products/aluminium-ceramic-cookware-set-7pcs","url":"https://cdn.shopify.com/s/files/1/0775/2207/5926/files/Premium_aluminium_body_with_durable_ceramic_non-stick_coating.png?v=1777124712","note":"7-piece ceramic non-stick cookware set (Sunshine brand not found at Kenyan online retailers)."},
  {"slug":"tenda-2mp-wifi-security-camera","name":"Tenda 2MP Wi-Fi Smart Security Camera","site":"Jumia Kenya","product":"CP3 Smart Security Camera Pan Tilt WiFi 6 Full HD Night Vision Motion Detection","page":"https://www.jumia.co.ke/tenda-cp3-smart-security-camera-pan-tilt-wifi-6-full-hd-night-vision-motion-detection-329681880.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/98/3140913/2.jpg"},
  {"slug":"tuya-16a-smart-plug","name":"Tuya 16A Wi-Fi Smart Plug (Energy Monitor)","site":"Jumia Kenya","product":"Smart WiFi Plug 16A with Energy Monitoring","page":"https://www.jumia.co.ke/tuya-smart-wifi-plug-16a-with-energy-monitoring-330511219.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/91/2115033/1.jpg"},
  {"slug":"eufy-2k-video-doorbell","name":"Eufy 2K Wi-Fi Video Doorbell","site":"Jumia Kenya","product":"EUFY VIDEO DOORBELL 2K (BATTERY-POWERED)","page":"https://www.jumia.co.ke/anker-eufy-video-doorbell-2k-battery-powered-325773634.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/43/6377523/1.jpg"},
  {"slug":"nike-air-force-1-07-white","name":"Nike Air Force 1 '07 — White","site":"Kicks Kenya","product":"Air Force 1 '07 - White/White","page":"https://kickskenya.com/products/air-force-1-07-white-white","url":"https://cdn.shopify.com/s/files/1/0502/5621/6213/files/CW2288-111Kicks3.jpg?v=1757516897","note":"Nike Air Force 1 '07 White/White (CW2288-111), Kicks Kenya."},
  {"slug":"adidas-ultraboost-light","name":"Adidas Ultraboost Light Running Shoes","site":"Uptown Luks Kenya","product":"adidas Ultraboost Light 23 \"Black\"","page":"https://uptownluks.co.ke/product/adidasultraboost-light-23-black","url":"https://uptownluks.co.ke/wp-content/uploads/2026/04/24934133_58229329_600.jpg","note":"adidas Ultraboost Light 23 in Black, Uptown Luks Kenya."},
  {"slug":"puma-rs-x-efekt","name":"Puma RS-X Efekt Sneakers","site":"Pewa Sneakers Kenya","product":"Puma RS-X","page":"https://pewasnearkers.co.ke/product/puma-rs-x","url":"https://pewasnearkers.co.ke/wp-content/uploads/2026/02/Puma-RS-X-.jpeg","note":"Puma RS-X (Efekt sub-line not listed by Kenyan retailers found)."},
  {"slug":"new-balance-574-grey","name":"New Balance 574 Core — Grey","site":"Kicks Kenya","product":"New Balance 574 Legacy Shoes Marblehead Castlerock","page":"https://kickskenya.com/products/new-balance-574-legacy-shoes-marblehead-castlerock","url":"https://cdn.shopify.com/s/files/1/0502/5621/6213/files/NBMarblehead3-708131.jpg?v=1757516735","note":"New Balance 574 in grey (Marblehead Castlerock)."},
  {"slug":"converse-chuck-70-low","name":"Converse Chuck 70 Low Top — Black","site":"Toppline Kenya","product":"Converse Chuck 70 LOW CUT DOUBLE SOLE SHOE-BLACK","page":"https://www.topplinekenya.com/shop/converse-chuck-70-low-cut-double-sole-shoe-black-1624?category=99","url":"https://www.topplinekenya.com/web/image/product.template/1624/image_1920?unique=43662df","note":"Converse Chuck 70 low-cut, black (double-sole edition)."},
  {"slug":"vans-old-skool-classic","name":"Vans Old Skool Classic Sneakers","site":"Kicks Zone Kenya","product":"Skater Vans Old Skool Black and White","page":"https://kickszonekenya.com/shop/vans-knu-skool-2","url":"https://kickszonekenya.com/wp-content/uploads/2026/02/1001651891.jpg"},
  {"slug":"nike-heritage-2-0-backpack","name":"Nike Heritage 2.0 Backpack (25L)","site":"Champion Kicks Kenya","product":"Nike Heritage Backpack Black","page":"https://championkicks.co.ke/products/nike-heritage-backpack-black","url":"https://cdn.shopify.com/s/files/1/0632/0734/2149/files/d92fe9c8c7fcea3e3519cb0aad6f0c86_jpg.jpg?v=1769236558","note":"Nike Heritage Backpack in black, Champion Kicks Kenya."},
  {"slug":"casio-vintage-digital-watch","name":"Casio Vintage Digital Watch A168WA","site":"Essential Accessories Kenya","product":"Casio A168WA Classic Digital Watch","page":"https://essentialaccessorieskenya.com/product/casio-a168wa/","url":"https://www.essentialaccessorieskenya.com/wp-content/uploads/2025/04/Casio_A168WA_Classic_Digital_Watch.jpg"},
  {"slug":"levis-classic-denim-jacket","name":"Levi's Classic Denim Trucker Jacket","site":"Manix Kenya (Levi's Kenya)","product":"Levi's Men's Trucker Jacket 72334-0783 – Spacedust","page":"https://manixclothing.com/levis-trucker-jacket-spacedust.html","url":"https://manixclothing.com/media/catalog/product/l/e/levi_s_men_s_trucker_jacket_72334-0783_spacedust_1_.jpg"},
  {"slug":"zara-floral-maxi-dress","name":"Zara Floral Print Maxi Dress","site":"Jumia Kenya","product":"Women's White Red Floral Print Cami Bodycon Maxi Dress - Summer Party Vacation Long Dress","page":"https://www.jumia.co.ke/fitron-womens-white-red-floral-print-cami-bodycon-maxi-dress-summer-party-vacation-long-dress-327475755.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/55/7574723/1.jpg","note":"Floral-print maxi dress (no Zara listing on Kenyan marketplaces)."},
  {"slug":"ergopro-mesh-office-chair","name":"ErgoPro Mesh Executive Office Chair","site":"Jumia Kenya","product":"Ergonomic Adjustable Office Chair – Black Mesh High-Back Executive Swivel Chair with Headrest / Mana","page":"https://www.jumia.co.ke/generic-ergonomic-adjustable-office-chair-black-mesh-high-back-executive-swivel-chair-with-headrest-manase-depot-327953923.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/32/9359723/1.jpg","note":"Black mesh high-back executive office chair."},
  {"slug":"oxford-a4-notebooks-3-pack","name":"Oxford Hardcover A4 Notebooks — Pack of 3","site":"Learning Pack Kenya","product":"Oxford Black n' Red A4 Hardback Casebound Notebook Ruled 192 Page Black 100080446","page":"https://learningpack.codingclubskenya.com/shop/1296","url":"https://image.codingclubskenya.com/oxford-black-n-red-a4-hardback-casebound-notebook-ruled-192-page-black-100080446.jpg","note":"Genuine Oxford A4 hardback notebook (single unit shown; seed lists a 3-pack)."},
  {"slug":"canon-pixma-g3430-printer","name":"Canon PIXMA G3430 All-in-One Ink Tank Printer","site":"Jumia Kenya","product":"PIXMA G3430 Inkjet A4 Wi-Fi","page":"https://www.jumia.co.ke/canon-pixma-g3430-inkjet-a4-wi-fi-301184827.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/52/0282623/1.jpg"},
  {"slug":"ps5-slim-digital-1tb","name":"Sony PlayStation 5 Slim Digital Edition (1TB)","site":"PhonePlace Kenya","product":"PS5 Slim Digital Edition","page":"https://www.phoneplacekenya.com/product/ps5-slim-digital-edition/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2025/06/PS5-Slim-Digital-Edition.jpg"},
  {"slug":"dualsense-wireless-controller","name":"Sony DualSense Wireless Controller — White","site":"PhonePlace Kenya","product":"PlayStation 5 DualSense Wireless Controller","page":"https://www.phoneplacekenya.com/product/playstation5-dualsense-wireless-controller/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2023/12/PlayStation-5-DualSense-Wireless-Controller.jpg"},
  {"slug":"logitech-g502-hero-mouse","name":"Logitech G502 HERO Gaming Mouse","site":"Avechi Kenya","product":"Logitech G502 Hero Wired Gaming Mouse","page":"https://avechi.co.ke/product/logitech-g502-hero-wired-gaming-mouse/","url":"https://avechi.co.ke/wp-content/uploads/2024/03/05e9f56f5a15a639e5a24030b4b60d7bad9f1934_1031570_910_005471_image1.jpg"},
  {"slug":"xbox-series-s-512gb","name":"Xbox Series S 512GB Console","site":"Avechi Kenya","product":"XBox Series S","page":"https://avechi.co.ke/product/xbox-series-s/","url":"https://avechi.co.ke/wp-content/uploads/2022/11/51oF3J2K-9S.jpg"},
  {"slug":"cerave-moisturising-lotion-473ml","name":"CeraVe Moisturising Lotion 473ml","site":"Jumia Kenya","product":"Daily Moisturizing Lotion 473ml","page":"https://www.jumia.co.ke/cerave-daily-moisturizing-lotion-473ml-325699480.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/08/4996523/1.jpg"},
  {"slug":"remington-ceramic-hair-straightener","name":"Remington Ceramic Hair Straightener","site":"Jumia Kenya","product":"RE-2081 Professional 2-in-1 Hair Straightener and Curler - Ceramic Flat Iron","page":"https://www.jumia.co.ke/remington-re-2081-professional-2-in-1-hair-straightener-and-curler-ceramic-flat-iron-329906224.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/42/2609923/2.jpg"},
  {"slug":"nivea-men-deep-clean-face-wash","name":"Nivea Men Deep Clean Face Wash 100ml","site":"Jumia Kenya","product":"Men Deep Face & Beard Wash Black Carbon NIVEA 100ml ,","page":"https://www.jumia.co.ke/men-deep-face-beard-wash-black-carbon-nivea-100ml-best-skin-mpg10605167.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/98/1498823/1.jpg","note":"NIVEA MEN DEEP face & beard wash 100ml (closest to Deep Clean)."},
  {"slug":"adjustable-dumbbell-set-20kg","name":"PowerFit Adjustable Dumbbell Set (20kg Pair)","site":"Jumia Kenya","product":"20kg Adjustable Chrome-Cast Dumbbell Set","page":"https://www.jumia.co.ke/generic-20kg-adjustable-chrome-cast-dumbbell-set-70306406.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/60/460307/1.jpg"},
  {"slug":"lotus-tpe-yoga-mat-6mm","name":"Lotus Anti-Slip TPE Yoga Mat 6mm","site":"Jumia Kenya","product":"6mm thick yoga mat, unisex, made of EVA foam, non-slip","page":"https://www.jumia.co.ke/generic-6mm-thick-yoga-mat-unisex-made-of-eva-foam-non-slip-suitable-for-yoga-pilates-training-fitness-and-home-gymnastics-and-outdoor-use.-dimensions-173cm-x-61cm-328383060.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/06/0383823/2.jpg","note":"6mm non-slip fitness/yoga mat (TPE/EVA foam class)."},
  {"slug":"highland-4-person-dome-tent","name":"Highland 4-Person Dome Tent","site":"Jumia Kenya","product":"4 Person Waterproof Camping Tent – Portable Outdoor Family Dome Tent with Rainfly & Carry Bag","page":"https://www.jumia.co.ke/generic-4-person-waterproof-camping-tent-portable-outdoor-family-dome-tent-with-rainfly-carry-bag-327720791.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/02/9739923/1.jpg"},
  {"slug":"freshlife-vacuum-flask-1l","name":"Freshlife Stainless Steel Vacuum Flask 1L","site":"Homelux Kenya","product":"Signature Stainless Steel Vacuum Flask (1L)","page":"https://homeluxkenya.com/products/stainless-steel-flask-1","url":"https://cdn.shopify.com/s/files/1/0778/5103/3876/files/Professional_Website_Upload.png?v=1788355332","note":"Signature 1L stainless steel vacuum flask (Freshlife brand not found online in Kenya)."},
  {"slug":"samsung-1-5hp-inverter-air-conditioner","name":"Samsung 1.5HP Inverter Air Conditioner","site":"Scartek Kenya","product":"Samsung AR12MQFRBWKNFA 12000 BTU Air Conditioner","page":"https://scartek.co.ke/product/samsung-ar12mqfrbwknfa-12000-btu-air-conditioner/","url":"https://scartek.co.ke/wp-content/uploads/2023/07/418.webp","note":"Samsung 12,000 BTU (1.5HP class) wall-mount split air conditioner."},
  {"slug":"nunix-2l-digital-air-fryer","name":"Nunix 2L Compact Air Fryer","site":"Jumia Kenya","product":"Air Fryer AF-10-2A Digital 10L 1400W – Large Capacity, Touch Control, Adjustable Temperature & Timer","page":"https://www.jumia.co.ke/nunix-air-fryer-af-10-2a-digital-10l-1400w-large-capacity-touch-control-adjustable-temperature-timer-black-329798386.html","url":"https://ke.jumia.is/unsafe/fit-in/1000x1000/filters:fill(white)/product/68/3897923/1.jpg","note":"Nunix AF-10-2A digital air fryer (Nunix's smallest digital model listed in Kenya is 5L+; no 2L model found)."},
  {"slug":"air-jordan-1-mid-mens","name":"Air Jordan 1 Mid (Men's)","site":"Kicks Kenya","product":"Air Jordan 1 Mid \"White Cannon\"","page":"https://kickskenya.com/products/air-jordan-1-mid-white-cannon","url":"https://cdn.shopify.com/s/files/1/0502/5621/6213/files/J1MidWomensKicksKenya.png?v=1760520852","note":"Air Jordan 1 Mid 'White Cannon' (teal/white), Kicks Kenya."},
  {"slug":"beats-solo-4-wireless-headphones","name":"Beats Solo 4 Wireless Headphones","site":"PhonePlace Kenya","product":"Beats Solo 4","page":"https://www.phoneplacekenya.com/product/beats-solo-4/","url":"https://www.phoneplacekenya.com/wp-content/uploads/2024/05/Beats-Solo-4-Matte-Black.jpg"}
];

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name) => {
  const i = args.indexOf(name);
  if (i >= 0) return args[i + 1] ?? "";
  const pref = args.find((a) => a.startsWith(name + "="));
  return pref ? pref.slice(name.length + 1) : "";
};

if (flag("--list")) {
  for (const s of SOURCES) console.log(`${s.slug.padEnd(40)} ${s.site.padEnd(28)} ${s.product}`);
  process.exit(0);
}

const only = opt("--only").split(",").map((s) => s.trim()).filter(Boolean);
const force = flag("--force");
const targets = only.length ? SOURCES.filter((s) => only.includes(s.slug)) : SOURCES;
if (only.length && targets.length !== only.length) {
  const known = new Set(SOURCES.map((s) => s.slug));
  console.error("Unknown slug(s):", only.filter((s) => !known.has(s)).join(", "));
  process.exit(1);
}

let sharp = null;
try { const mod = await import("sharp"); sharp = mod.default ?? mod; sharp.cache(false); } catch { /* optional */ }

mkdirSync(OUT_DIR, { recursive: true });

function runCurl(url, referer, dest) {
  const curlArgs = ["-sL", "--fail", "-A", UA, "-m", "60"];
  if (referer) curlArgs.push("-e", referer);
  curlArgs.push("-o", dest, url);
  const res = spawnSync("curl", curlArgs, { encoding: "utf8" });
  if (res.error) return { ok: false, missingCurl: true };
  return { ok: res.status === 0 && existsSync(dest) && statSync(dest).size > 500 };
}

async function runFetch(url, referer, dest) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "image/avif,image/webp,image/*,*/*;q=0.8", ...(referer ? { Referer: referer } : {}) } });
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 500) return false;
    writeFileSync(dest, buf);
    return true;
  } catch { return false; }
}

async function fetchOne(entry) {
  const jpgPath = path.join(OUT_DIR, entry.slug + ".jpg");
  const tmp = path.join(OUT_DIR, `.tmp-${entry.slug}`);
  const result = { slug: entry.slug, name: entry.name, site: entry.site, product: entry.product, page: entry.page, sourceImage: entry.url };
  if (entry.note) result.note = entry.note;

  const existingOk = !force && existsSync(jpgPath) && statSync(jpgPath).size > 1000;
  if (!existingOk) {
    if (existsSync(tmp)) { try { unlinkSync(tmp); } catch {} }
    let dl = runCurl(entry.url, entry.page, tmp);
    if (!dl.ok && dl.missingCurl) { if (!(await runFetch(entry.url, entry.page, tmp))) throw new Error("download failed (curl missing, fetch failed)"); }
    else if (!dl.ok) {
      // one retry without referer, then via fetch
      dl = runCurl(entry.url, "", tmp);
      if (!dl.ok && !(await runFetch(entry.url, entry.page, tmp))) throw new Error("download failed");
    }
    if (sharp) {
      const meta = await sharp(tmp).metadata();
      if (!meta.width || meta.width < 200) { try { unlinkSync(tmp); } catch {} throw new Error("downloaded file is not a usable image"); }
      await sharp(tmp).rotate().resize(MAX_PX, MAX_PX, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: JPEG_QUALITY, chromaSubsampling: "4:4:4" }).toFile(jpgPath);
      // Windows can keep the source handle open for a moment (webp/avif) — retry the cleanup.
      for (let attempt = 0; attempt < 8 && existsSync(tmp); attempt++) {
        try { unlinkSync(tmp); } catch { await new Promise((r) => setTimeout(r, 150 * (attempt + 1))); }
      }
    } else {
      // no sharp: keep original bytes/extension
      const ext = (entry.url.split("?")[0].match(/\.(jpe?g|png|webp|avif)$/i) || [".jpg"])[0].toLowerCase().replace(".jpeg", ".jpg");
      const altPath = path.join(OUT_DIR, entry.slug + ext);
      writeFileSync(altPath, readFileSync(tmp));
      try { unlinkSync(tmp); } catch {}
      result.warning = "sharp not installed: saved original " + ext + " instead of JPEG";
    }
  }
  const finalPath = existsSync(jpgPath) ? jpgPath : null;
  result.file = "/products/real/" + (finalPath ? entry.slug + ".jpg" : "(original format)");
  if (finalPath) {
    result.bytes = statSync(finalPath).size;
    if (sharp) { const m = await sharp(finalPath).metadata(); result.width = m.width; result.height = m.height; }
  }
  return result;
}

const manifestPath = path.join(OUT_DIR, "manifest.json");
const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : { images: [] };
const bySlug = new Map((previous.images || []).map((i) => [i.slug, i]));

const failures = [];
let done = 0;
for (const entry of targets) {
  process.stdout.write(`[${String(++done).padStart(2)}/${targets.length}] ${entry.slug} <- ${entry.site} ... `);
  try {
    const r = await fetchOne(entry);
    bySlug.set(entry.slug, r);
    console.log(`ok (${r.width ?? "?"}x${r.height ?? "?"}, ${Math.round((r.bytes ?? 0) / 1024)} KB)`);
  } catch (e) {
    console.log("FAILED:", e.message);
    failures.push({ slug: entry.slug, error: e.message });
  }
}

const images = SOURCES.map((s) => bySlug.get(s.slug)).filter(Boolean);
writeFileSync(manifestPath, JSON.stringify({ generatedAt: new Date().toISOString(), count: images.length, images }, null, 2) + "\n");

// CREDITS.md
const esc = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
const rows = images.map((i) => `| \`${i.slug}\` | ${esc(i.name)} | ${esc(i.site)} | [${esc(i.product)}](${i.page}) | [image](${i.sourceImage}) | ${esc(i.note ?? "")} |`);
const credits = `# Real product images — sources & credits

These photographs/renders were downloaded from Kenyan online retailers for the CHAP demo catalogue.
Each file in this folder is named after the product slug it belongs to (\`<slug>.jpg\`, max ${MAX_PX}px, JPEG).

- **Primary source:** [PhonePlace Kenya](https://www.phoneplacekenya.com/) — ${images.filter((i) => i.site === "PhonePlace Kenya").length} images
- **Other Kenyan retailers:** Avechi, Jumia Kenya, Kicks Kenya, Toppline Kenya, Bruhm Kenya, Buytec, Scartek, Trewrld, MDT Retail, Techstore, Smart Hub Kenya, Nairobi Home Appliances, iDecorators Kenya, Homelux Kenya, Essential Accessories Kenya, Uptown Luks, Pewa Sneakers, Kicks Zone Kenya, Champion Kicks, Manix Kenya, Learning Pack Kenya.

> Product names, logos and imagery are trademarks of their respective owners. Images are used here to represent the products in the demo shop; replace them with your own licensed photography before launching a commercial store. Where a seeded demo product has no exact match in Kenya, the closest genuine product is used and the difference is noted in the last column.

| Slug | CHAP product | Retailer | Retailer listing | Source image | Match notes |
| --- | --- | --- | --- | --- | --- |
${rows.join("\n")}
`;
writeFileSync(path.join(OUT_DIR, "CREDITS.md"), credits);

console.log(`\nSaved ${targets.length - failures.length}/${targets.length} images to public/products/real (manifest: ${images.length} entries).`);
if (failures.length) { console.error("Failed:", failures); process.exit(1); }
