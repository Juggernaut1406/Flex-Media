const THEME_LIST=[["graphite","Graphite","#3a3b42"],["midnight","Midnight Blue","#2b4c9b"],
["crimson","Crimson Red","#e5324d"],["emerald","Emerald","#22c97c"],["dragon","Dragon Orange","#ff8a1e"],
["teal","Teal","#17b8c4"],["ocean","Ocean","#38b6e3"],["forest","Forest","#7ac74f"],
["sunset","Sunset","#ff7847"],["monochrome","Monochrome","#e8e8e8"],["light","Light Gray","#d8dae0"],
["videostore","90s Video Store","#ffc629"],["neon","80s Neon","#ff3fd0"],["vhs","Old TV and VHS","#8a4b22"],
["nes","NES","#b5121b"],["snes","Super Nintendo","#5b4bab"],["n64","Nintendo 64","#f2b705"],["gamecube","GameCube","#7b68d9"],["wii","Wii","#0a7198"],["switch","Switch","#ff6b75"],["switch2","Switch 2","#ff7a5c"],["gb","Game Boy","#7d1849"],["gbc","Game Boy Color","#c78bff"],["gba","Game Boy Advance","#9d93ff"],["ds","Nintendo DS","#1766b8"],["n3ds","Nintendo 3DS","#c4161c"],["genesis","Genesis","#ff5a52"],["gamegear","Game Gear","#4d9bff"],["saturn","Saturn","#6c9dff"],["dreamcast","Dreamcast","#e2571a"],["playstation","PlayStation","#6f95d8"],["ps2","PlayStation 2","#5aa0ff"],["psp","PSP","#6cc6ff"],["vita","PS Vita","#6bbcff"],["xbox","Xbox","#8fdd3a"],["xbox360","Xbox 360","#3a7009"],["arcade","Arcade","#ff57ac"]];
// console themes: photo, background, color, lettering, stripe
const CONSOLE_LOOK={"odyssey":["","#e9e4d8","#7a3d12","#1f1a14",["#fffdf8","#7a3d12","#fffdf8"]],"channelf":["","#15100c","#f2c12e","#fbf1df",["#33271e","#f2c12e","#33271e"]],"atari2600":["","#120b07","#f07a1e","#ffeeda",["#312015","#f07a1e","#312015"]],"odyssey2":["","#121316","#ffb400","#f3f4f6",["#2e3238","#ffb400","#2e3238"]],"intellivision":["","#17100a","#e0ab3c","#fdf2dc",["#382a1c","#e0ab3c","#382a1c"]],"colecovision":["","#0b0c10","#4aa8ff","#f5f7fa",["#282c35","#4aa8ff","#282c35"]],"vectrex":["","#020308","#9fd8ff","#e8f4ff",["#0e1526","#9fd8ff","#0e1526"]],"atari5200":["","#0c0d10","#ff8a2a","#f4f6f8",["#272b31","#ff8a2a","#272b31"]],"mastersystem":["","#f2f3f5","#d4131f","#15171b",["#fff","#d4131f","#fff"]],"atari7800":["","#101114","#ff5a3c","#f7f8fa",["#2c3036","#ff5a3c","#2c3036"]],"turbografx":["","#100c0a","#ff6a1a","#fff3ea",["#30251e","#ff6a1a","#30251e"]],"lynx":["","#0e0f11","#ffb21e","#f6f5f0",["#2a2e34","#ffb21e","#2a2e34"]],"neogeo":["","#0a0a0c","#e8c252","#fbf7ea",["#25252d","#e8c252","#25252d"]],"cdi":["","#0b1220","#6fb1ff","#eef4ff",["#22304e","#6fb1ff","#22304e"]],"threedo":["","#0c0c0e","#f2b632","#f7f6f2",["#27272d","#f2b632","#27272d"]],"jaguar":["","#0a0606","#ff2b2b","#fff1ee",["#291414","#ff2b2b","#291414"]],"virtualboy":["","#0a0000","#ff2018","#ff3a30",["#260303","#ff2018","#260303"]],"ngpc":["","#0c1420","#5fd0ff","#f0f7ff",["#253b58","#5fd0ff","#253b58"]],"wonderswan":["","#101a2a","#8fd6ff","#f4f9ff",["#2b4269","#8fd6ff","#2b4269"]],"ngage":["","#12161b","#6fd06a","#f2f6fa",["#2e3843","#6fd06a","#2e3843"]],"ps3":["","#05070c","#fff","#f6f9ff",["#1a2334","#fff","#1a2334"]],"wiiu":["","#e8f1f5","#0097c4","#1d3440",["#fff","#0097c4","#fff"]],"ps4":["","#00246b","#fff","#fff",["#124fbb","#fff","#124fbb"]],"xboxone":["","#101010","#1db11d","#fff",["#2b2b2b","#1db11d","#2b2b2b"]],"ps5":["","#0b0d12","#fff","#fff",["#232834","#fff","#232834"]],"xboxseries":["","#0d110d","#9bf00b","#fff",["#262e26","#9bf00b","#262e26"]],"steamdeck":["","#0f141b","#1a9fff","#fff",["#283441","#1a9fff","#283441"]],"nes":["nes","#dcdad5","#b5121b","#1b1a1c",["#1b1a1c","#1b1a1c","#b5121b","#1b1a1c"]],"snes":["snes","#dddbe6","#5b4bab","#23203a",["#a59dcb","#5b4bab","#a59dcb"]],"n64":["n64","#45474d","#f2b705","#f4f5f7",["#e4002b","#009e49","#2a50c8","#ffc20e"]],"gamecube":["gamecube","#241c46","#7b68d9","#f3f0ff",["#6549c9","#a7a4b6","#6549c9"]],"wii":["wii","#eceff1","#0a7198","#2a3338",["#34beed","#c9d6dc","#34beed"]],"switch":["switch","#1f1f22","#ff6b75","#f7f7f8",["#0ab9e6","#0ab9e6","#55555e","#ff3c4b","#ff3c4b"]],"switch2":["switch2","#121317","#ff7a5c","#f5f6f8",["#35b6dd","#1a1c21","#1a1c21","#ff7a5c"]],"gb":["gb","#c3cc9c","#7d1849","#1c2415",["#8f1f54","#2b3a8c"]],"gbc":["gbc","#1c1330","#c78bff","#f6f0ff",["#e0305f","#8a4fd0","#79c829","#f7c600","#1f9bd7"]],"gba":["gba","#14123a","#9d93ff","#f3f2ff",["#5546a8","#9d93ff","#5fd0e6"]],"ds":["ds","#e6e9ee","#1766b8","#1c2230",["#9aa1ab","#1766b8"]],"n3ds":["n3ds","#e9eef0","#c4161c","#152326",["#0f8f9c","#c4161c","#0f8f9c"]],"genesis":["genesis","#0d0d0f","#ff5a52","#f6f3ee",["#26262b","#d8212a","#e0b04a"]],"gamegear":["gamegear","#101115","#4d9bff","#f4f6fa",["#e2231a","#19a15f","#1e6fd0"]],"saturn":["saturn","#0b1020","#6c9dff","#eef3ff",["#2d5fb4","#b9c2d4","#2d5fb4"]],"dreamcast":["dreamcast","#eceae6","#e2571a","#1c1a18",["#f26522","#d9d6d0","#d9d6d0"]],"playstation":["ps1","#c5c4c2","#31408c","#19191c",["#00846c","#e4414f","#8aa4dc","#d885b0"]],"ps2":["ps2","#05070f","#5aa0ff","#eaf1ff",["#101830","#2a62d8","#8a6bff","#2a62d8","#101830"]],"psp":["psp","#1268b8","#ffffff","#f1f8ff",["#0f1013","#c7d3dd","#0f1013"]],"vita":["vita","#1289dd","#8ff0dc","#f2f7ff",["#2f5bb5","#8fe0e6","#2f5bb5"]],"xbox":["xbox","#050a03","#a6f12a","#f0f8ea",["#141d11","#7fc31c","#141d11"]],"xbox360":["xbox360","#dfe3e4","#3c7a08","#20261f",["#c6cec6","#7fba1c","#c6cec6"]],"arcade":["arcade","#0a0518","#ff57ac","#fdf3ff",["#ff2d95","#7b2dff","#19d3ff"]]};
// when each one came out, here; the list goes from the first to the last
const CON_YEAR={"odyssey":1972,"channelf":1976,"atari2600":1977,"odyssey2":1978,"intellivision":1979,"arcade":1980,"colecovision":1982,"vectrex":1982.1,"atari5200":1982.2,"nes":1985,"mastersystem":1986,"atari7800":1986.1,"genesis":1989.1,"gb":1989,"turbografx":1989.2,"lynx":1989.3,"neogeo":1990,"gamegear":1991,"snes":1991.1,"cdi":1991.2,"threedo":1993,"jaguar":1993.1,"saturn":1995,"virtualboy":1995.1,"playstation":1995.2,"n64":1996,"gbc":1998,"dreamcast":1999,"ngpc":1999.1,"wonderswan":1999.2,"ps2":2000,"gba":2001,"gamecube":2001.1,"xbox":2001.2,"ngage":2003,"ds":2004,"psp":2005,"xbox360":2005.1,"ps3":2006,"wii":2006.1,"n3ds":2011,"vita":2012,"wiiu":2012.1,"ps4":2013,"xboxone":2013.1,"switch":2017,"ps5":2020,"xboxseries":2020.1,"steamdeck":2022,"switch2":2025};
THEME_LIST.push(["odyssey","Magnavox Odyssey","#7a3d12"],["channelf","Channel F","#f2c12e"],["atari2600","Atari 2600","#f07a1e"],["odyssey2","Odyssey²","#ffb400"],["intellivision","Intellivision","#e0ab3c"],["colecovision","ColecoVision","#4aa8ff"],["vectrex","Vectrex","#9fd8ff"],["atari5200","Atari 5200","#ff8a2a"],["mastersystem","Master System","#d4131f"],["atari7800","Atari 7800","#ff5a3c"],["turbografx","TurboGrafx-16","#ff6a1a"],["lynx","Atari Lynx","#ffb21e"],["neogeo","Neo Geo","#e8c252"],["cdi","CD-i","#6fb1ff"],["threedo","3DO","#f2b632"],["jaguar","Atari Jaguar","#ff2b2b"],["virtualboy","Virtual Boy","#ff2018"],["ngpc","Neo Geo Pocket Color","#5fd0ff"],["wonderswan","WonderSwan","#8fd6ff"],["ngage","N-Gage","#6fd06a"],["ps3","PlayStation 3","#fff"],["wiiu","Wii U","#0097c4"],["ps4","PlayStation 4","#fff"],["xboxone","Xbox One","#1db11d"],["ps5","PlayStation 5","#fff"],["xboxseries","Xbox Series X","#9bf00b"],["steamdeck","Steam Deck","#1a9fff"]);THEME_LIST.sort((a,b)=>(CON_YEAR[a[0]]||0)-(CON_YEAR[b[0]]||0));
const CONSOLE_THEMES=Object.keys(CONSOLE_LOOK),PALE=["light", "playstation", "nes", "snes", "wii", "gb", "ds", "n3ds", "dreamcast", "xbox360", "odyssey", "mastersystem", "wiiu"];
const ICONS={
 archive:'<span class="navicon archive"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M216 96v96a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8V96Z" opacity=".2"/><path d="M224 48H32a16 16 0 0 0-16 16v24a16 16 0 0 0 16 16v88a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16v-88a16 16 0 0 0 16-16V64a16 16 0 0 0-16-16m-16 144H48v-88h160Zm16-104H32V64h192zM96 136a8 8 0 0 1 8-8h48a8 8 0 0 1 0 16h-48a8 8 0 0 1-8-8"/></g></svg></span>',
 music:'<span class="navicon music"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M128 184a40 40 0 1 1-40-40a40 40 0 0 1 40 40" opacity=".2"/><path d="m210.3 56.34l-80-24A8 8 0 0 0 120 40v108.26A48 48 0 1 0 136 184V98.75l69.7 20.91A8 8 0 0 0 216 112V64a8 8 0 0 0-5.7-7.66M88 216a32 32 0 1 1 32-32a32 32 0 0 1-32 32m112-114.75l-64-19.2v-31.3L200 70Z"/></g></svg></span>',
 musicvid:'<span class="navicon musicvid"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M216 48H40a8 8 0 0 0-8 8v112a8 8 0 0 0 8 8h176a8 8 0 0 0 8-8V56a8 8 0 0 0-8-8m-104 96V80l48 32Z" opacity=".2"/><path d="m164.44 105.34l-48-32A8 8 0 0 0 104 80v64a8 8 0 0 0 12.44 6.66l48-32a8 8 0 0 0 0-13.32M120 129.05V95l25.58 17ZM216 40H40a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 128H40V56h176zm16 40a8 8 0 0 1-8 8H32a8 8 0 0 1 0-16h192a8 8 0 0 1 8 8"/></g></svg></span>',
 audiobooks:'<span class="navicon audiobooks"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M80 144v40a16 16 0 0 1-16 16H48a16 16 0 0 1-16-16v-56h32a16 16 0 0 1 16 16m112-16a16 16 0 0 0-16 16v40a16 16 0 0 0 16 16h16a16 16 0 0 0 16-16v-56Z" opacity=".2"/><path d="M201.89 54.66A104.08 104.08 0 0 0 24 128v56a24 24 0 0 0 24 24h16a24 24 0 0 0 24-24v-40a24 24 0 0 0-24-24H40.36A88 88 0 0 1 128 40h.67a87.71 87.71 0 0 1 87 80H192a24 24 0 0 0-24 24v40a24 24 0 0 0 24 24h16a24 24 0 0 0 24-24v-56a103.4 103.4 0 0 0-30.11-73.34M64 136a8 8 0 0 1 8 8v40a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8v-48Zm152 48a8 8 0 0 1-8 8h-16a8 8 0 0 1-8-8v-40a8 8 0 0 1 8-8h24Z"/></g></svg></span>',
 podcasts:'<span class="navicon podcasts"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M168 64v64a40 40 0 0 1-40 40a40 40 0 0 1-40-40V64a40 40 0 0 1 40-40a40 40 0 0 1 40 40" opacity=".2"/><path d="M128 176a48.05 48.05 0 0 0 48-48V64a48 48 0 0 0-96 0v64a48.05 48.05 0 0 0 48 48M96 64a32 32 0 0 1 64 0v64a32 32 0 0 1-64 0Zm40 143.6V240a8 8 0 0 1-16 0v-32.4A80.11 80.11 0 0 1 48 128a8 8 0 0 1 16 0a64 64 0 0 0 128 0a8 8 0 0 1 16 0a80.11 80.11 0 0 1-72 79.6"/></g></svg></span>',
 books:'<span class="navicon books"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M232 56v144h-72a32 32 0 0 0-32 32a32 32 0 0 0-32-32H24V56h72a32 32 0 0 1 32 32a32 32 0 0 1 32-32Z" opacity=".2"/><path d="M232 48h-72a40 40 0 0 0-32 16a40 40 0 0 0-32-16H24a8 8 0 0 0-8 8v144a8 8 0 0 0 8 8h72a24 24 0 0 1 24 24a8 8 0 0 0 16 0a24 24 0 0 1 24-24h72a8 8 0 0 0 8-8V56a8 8 0 0 0-8-8M96 192H32V64h64a24 24 0 0 1 24 24v112a39.8 39.8 0 0 0-24-8m128 0h-64a39.8 39.8 0 0 0-24 8V88a24 24 0 0 1 24-24h64Z"/></g></svg></span>',
 gallery:'<span class="navicon gallery"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M224 56v122.06l-39.72-39.72a8 8 0 0 0-11.31 0L147.31 164l-49.65-49.66a8 8 0 0 0-11.32 0L32 168.69V56a8 8 0 0 1 8-8h176a8 8 0 0 1 8 8" opacity=".2"/><path d="M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16m0 16v102.75l-26.07-26.06a16 16 0 0 0-22.63 0l-20 20l-44-44a16 16 0 0 0-22.62 0L40 149.37V56ZM40 172l52-52l80 80H40Zm176 28h-21.37l-36-36l20-20L216 181.38zm-72-100a12 12 0 1 1 12 12a12 12 0 0 1-12-12"/></g></svg></span>',
 verticals:'<span class="navicon verticals"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M192 56v144H64V56Z" opacity=".2"/><path d="M176 16H80a24 24 0 0 0-24 24v176a24 24 0 0 0 24 24h96a24 24 0 0 0 24-24V40a24 24 0 0 0-24-24M72 64h112v128H72Zm8-32h96a8 8 0 0 1 8 8v8H72v-8a8 8 0 0 1 8-8m96 192H80a8 8 0 0 1-8-8v-8h112v8a8 8 0 0 1-8 8"/></g></svg></span>',
 home:'<span class="navicon home"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M216 120v96h-64v-64h-48v64H40v-96a8 8 0 0 1 2.34-5.66l80-80a8 8 0 0 1 11.32 0l80 80A8 8 0 0 1 216 120" opacity=".2"/><path d="m219.31 108.68l-80-80a16 16 0 0 0-22.62 0l-80 80A15.87 15.87 0 0 0 32 120v96a8 8 0 0 0 8 8h64a8 8 0 0 0 8-8v-56h32v56a8 8 0 0 0 8 8h64a8 8 0 0 0 8-8v-96a15.87 15.87 0 0 0-4.69-11.32M208 208h-48v-56a8 8 0 0 0-8-8h-48a8 8 0 0 0-8 8v56H48v-88l80-80l80 80Z"/></g></svg></span>',
 tv:'<span class="navicon tv"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M152 72v136H40a8 8 0 0 1-8-8V80a8 8 0 0 1 8-8Z" opacity=".2"/><path d="M216 64h-68.69l34.35-34.34a8 8 0 1 0-11.32-11.32L128 60.69L85.66 18.34a8 8 0 0 0-11.32 11.32L108.69 64H40a16 16 0 0 0-16 16v120a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V80a16 16 0 0 0-16-16M40 80h104v120H40Zm176 120h-56V80h56zm-16-84a12 12 0 1 1-12-12a12 12 0 0 1 12 12m0 48a12 12 0 1 1-12-12a12 12 0 0 1 12 12"/></g></svg></span>',
 movies:'<span class="navicon movies"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M32 176h192v24a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8ZM216 48H40a8 8 0 0 0-8 8v24h192V56a8 8 0 0 0-8-8" opacity=".2"/><path d="M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16M40 88h80v80H40Zm96-16V56h32v16Zm-16 0H88V56h32Zm0 112v16H88v-16Zm16 0h32v16h-32Zm0-16V88h80v80Zm80-96h-32V56h32ZM72 56v16H40V56ZM40 184h32v16H40Zm176 16h-32v-16h32z"/></g></svg></span>',
 vstore:'<span class="navicon vstore"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M224 96v16a32 32 0 0 1-64 0V96H96v16a32 32 0 0 1-64 0V96l14-50a8 8 0 0 1 8-6h148a8 8 0 0 1 8 6Z" opacity=".2"/><path d="M232 96a7.9 7.9 0 0 0-.3-2.200L217.350 43.600A16.070 16.070 0 0 0 202 32H54a16.070 16.070 0 0 0-15.350 11.600L24.310 93.800A7.900 7.900 0 0 0 24 96v16a40 40 0 0 0 16 32v72a8 8 0 0 0 8 8h160a8 8 0 0 0 8-8v-72a40 40 0 0 0 16-32ZM54 48h148l11.420 40H42.610Zm50 56h48v8a24 24 0 0 1-48 0Zm-16 0v8a24 24 0 0 1-35.120 21.260a7.900 7.900 0 0 0-1.820-1.060A24 24 0 0 1 40 112v-8Zm112 104H56v-56.800a40.570 40.570 0 0 0 8 .8a40 40 0 0 0 32-16a40 40 0 0 0 64 0a40 40 0 0 0 32 16a40.570 40.570 0 0 0 8-.8Zm4.930-75.800a8.080 8.080 0 0 0-1.800 1.050A24 24 0 0 1 168 112v-8h48v8a24 24 0 0 1-11.070 20.200Z"/></g></svg></span>',
 shows:'<span class="navicon shows"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M208 48H48a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V64a16 16 0 0 0-16-16m-96 104V88l48 32Z" opacity=".2"/><path d="M208 40H48a24 24 0 0 0-24 24v112a24 24 0 0 0 24 24h160a24 24 0 0 0 24-24V64a24 24 0 0 0-24-24m8 136a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8V64a8 8 0 0 1 8-8h160a8 8 0 0 1 8 8Zm-48 48a8 8 0 0 1-8 8H96a8 8 0 0 1 0-16h64a8 8 0 0 1 8 8m-3.56-110.66l-48-32A8 8 0 0 0 104 88v64a8 8 0 0 0 12.44 6.66l48-32a8 8 0 0 0 0-13.32M120 137.05V103l25.58 17Z"/></g></svg></span>',
 games:'<span class="navicon games"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M216.86 207.57a28 28 0 0 1-24.66-7.77L150.09 152H172a51.94 51.94 0 0 0 51.2-61l16.36 84.17a28 28 0 0 1-22.7 32.4" opacity=".2"/><path d="M176 112h-24a8 8 0 0 1 0-16h24a8 8 0 0 1 0 16m-72-16h-8v-8a8 8 0 0 0-16 0v8h-8a8 8 0 0 0 0 16h8v8a8 8 0 0 0 16 0v-8h8a8 8 0 0 0 0-16m137.48 104.65a36 36 0 0 1-54.94 4.81c-.12-.12-.24-.24-.35-.37L146.48 160h-37l-39.67 45.09l-.35.37A36.08 36.08 0 0 1 44 216a36 36 0 0 1-35.44-42.25a.7.7 0 0 1 0-.14l16.37-84.09A59.88 59.88 0 0 1 83.89 40H172a60.08 60.08 0 0 1 59 49.25v.18l16.37 84.17a.7.7 0 0 1 0 .14a35.74 35.74 0 0 1-5.89 26.91M172 144a44 44 0 0 0 0-88H83.89a43.9 43.9 0 0 0-43.21 36.37v.13L24.3 176.59A20 20 0 0 0 58 194.3l41.92-47.59a8 8 0 0 1 6-2.71Zm59.7 32.59l-8.74-45A60 60 0 0 1 172 160h-4.2l30.2 34.31a20.09 20.09 0 0 0 17.46 5.39a20 20 0 0 0 16.23-23.11Z"/></g></svg></span>',
 watchlist:'<span class="navicon watchlist"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="M192 176v48l-64-40l-64 40v-48l64-40Z" opacity=".2"/><path d="M184 32H72a16 16 0 0 0-16 16v176a8 8 0 0 0 12.24 6.78L128 193.43l59.77 37.35A8 8 0 0 0 200 224V48a16 16 0 0 0-16-16m0 16v113.57l-51.77-32.35a8 8 0 0 0-8.48 0L72 161.56V48Zm-51.77 129.22a8 8 0 0 0-8.48 0L72 209.57v-29.14l56-35l56 35v29.14Z"/></g></svg></span>',
 settings:'<span class="navicon settings"><svg width="30" height="30" style="color:#eef1f6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="currentColor"><path d="m207.86 123.18l16.78-21a99 99 0 0 0-10.07-24.29l-26.7-3a81 81 0 0 0-6.81-6.81l-3-26.71a99.4 99.4 0 0 0-24.3-10l-21 16.77a82 82 0 0 0-9.64 0l-21-16.78a99 99 0 0 0-24.21 10.07l-3 26.7a81 81 0 0 0-6.81 6.81l-26.71 3a99.4 99.4 0 0 0-10 24.3l16.77 21a82 82 0 0 0 0 9.64l-16.78 21a99 99 0 0 0 10.07 24.29l26.7 3a81 81 0 0 0 6.81 6.81l3 26.71a99.4 99.4 0 0 0 24.3 10l21-16.77a82 82 0 0 0 9.64 0l21 16.78a99 99 0 0 0 24.29-10.07l3-26.7a81 81 0 0 0 6.81-6.81l26.71-3a99.4 99.4 0 0 0 10-24.3l-16.77-21a82 82 0 0 0-.08-9.64M128 168a40 40 0 1 1 40-40a40 40 0 0 1-40 40" opacity=".2"/><path d="M128 80a48 48 0 1 0 48 48a48.05 48.05 0 0 0-48-48m0 80a32 32 0 1 1 32-32a32 32 0 0 1-32 32m88-29.84q.06-2.16 0-4.32l14.92-18.64a8 8 0 0 0 1.48-7.06a107.6 107.6 0 0 0-10.88-26.25a8 8 0 0 0-6-3.93l-23.72-2.64q-1.48-1.56-3-3L186 40.54a8 8 0 0 0-3.94-6a107.3 107.3 0 0 0-26.25-10.86a8 8 0 0 0-7.06 1.48L130.16 40h-4.32L107.2 25.11a8 8 0 0 0-7.06-1.48a107.6 107.6 0 0 0-26.25 10.88a8 8 0 0 0-3.93 6l-2.64 23.76q-1.56 1.49-3 3L40.54 70a8 8 0 0 0-6 3.94a107.7 107.7 0 0 0-10.87 26.25a8 8 0 0 0 1.49 7.06L40 125.84v4.32L25.11 148.8a8 8 0 0 0-1.48 7.06a107.6 107.6 0 0 0 10.88 26.25a8 8 0 0 0 6 3.93l23.72 2.64q1.49 1.56 3 3L70 215.46a8 8 0 0 0 3.94 6a107.7 107.7 0 0 0 26.25 10.87a8 8 0 0 0 7.06-1.49L125.84 216q2.16.06 4.32 0l18.64 14.92a8 8 0 0 0 7.06 1.48a107.2 107.2 0 0 0 26.25-10.88a8 8 0 0 0 3.93-6l2.64-23.72q1.56-1.48 3-3l23.78-2.8a8 8 0 0 0 6-3.94a107.7 107.7 0 0 0 10.87-26.25a8 8 0 0 0-1.49-7.06Zm-16.1-6.5a74 74 0 0 1 0 8.68a8 8 0 0 0 1.74 5.48l14.19 17.73a91.6 91.6 0 0 1-6.23 15l-22.6 2.56a8 8 0 0 0-5.1 2.64a74 74 0 0 1-6.14 6.14a8 8 0 0 0-2.64 5.1l-2.51 22.58a91.3 91.3 0 0 1-15 6.23l-17.74-14.19a8 8 0 0 0-5-1.75h-.48a74 74 0 0 1-8.68 0a8.06 8.06 0 0 0-5.48 1.74l-17.78 14.2a91.6 91.6 0 0 1-15-6.23L82.89 187a8 8 0 0 0-2.64-5.1a74 74 0 0 1-6.14-6.14a8 8 0 0 0-5.1-2.64l-22.58-2.52a91.3 91.3 0 0 1-6.23-15l14.19-17.74a8 8 0 0 0 1.74-5.48a74 74 0 0 1 0-8.68a8 8 0 0 0-1.74-5.48L40.2 100.45a91.6 91.6 0 0 1 6.23-15L69 82.89a8 8 0 0 0 5.1-2.64a74 74 0 0 1 6.14-6.14A8 8 0 0 0 82.89 69l2.51-22.57a91.3 91.3 0 0 1 15-6.23l17.74 14.19a8 8 0 0 0 5.48 1.74a74 74 0 0 1 8.68 0a8.06 8.06 0 0 0 5.48-1.74l17.77-14.19a91.6 91.6 0 0 1 15 6.23L173.11 69a8 8 0 0 0 2.64 5.1a74 74 0 0 1 6.14 6.14a8 8 0 0 0 5.1 2.64l22.58 2.51a91.3 91.3 0 0 1 6.23 15l-14.19 17.74a8 8 0 0 0-1.74 5.53Z"/></g></svg></span>',
};
const NAV=[["home","Home"],["tv","Live TV"],["movies","Movies"],["shows","TV Shows"],["games","Games"],["archive","Internet Archive"],["music","Music"],["musicvid","Music Videos"],["audiobooks","Audiobooks"],["podcasts","Podcasts"],["books","Books"],["gallery","Gallery"],["verticals","Verticals"],["watchlist","Watchlist"],["settings","Settings"]];
const SORTS=[["added-desc","Recently added"],["title","Title A to Z"],["year-desc","Newest"],["year","Oldest"]];
let LIB={movies:[],shows:[],games:[],music:[],music_videos:[],audiobooks:[],podcasts:[],books:[],gallery:[],verticals:[]}, view="home", sort="title", letter="", shown=96, detailItem=null, detailSeason=null;
let libFilter=null, filtersOpen=false, lastRealPosters=-1, gameSearch="";
let gamesFlat=false;
let vidAll=false;            // TV shows and movies on one page
const isVid=v=>v==="movies"||v==="shows";
let gameTileSize=176,tileSaveT=null;
function applyTileSize(px,save){
  gameTileSize=Math.max(100,Math.min(440,Math.round(+px)||176));
  sizer(gameTileSize);
  const s=document.getElementById("tileSize");
  if(s&&+s.value!==gameTileSize)s.value=gameTileSize;
  const l=document.getElementById("tileSizeVal");
  if(l)l.textContent=Math.round(gameTileSize/1.76)+"%";
  if(save){clearTimeout(tileSaveT);tileSaveT=setTimeout(()=>{
    post("/api/config",{game_tile_size:gameTileSize}).then(()=>{
      APP_CONFIG.game_tile_size=gameTileSize}).catch(()=>{})},300)}
}
const GENRES=["Animation","Action & Adventure","Anime","Sci-Fi & Fantasy","Comedy","Crime","Drama","Family"];
let continueList=[]; try{continueList=JSON.parse(localStorage.getItem("tf-continue")||"[]")}catch(e){}
function saveContinue(){localStorage.setItem("tf-continue",JSON.stringify(continueList.slice(0,24)))}
function recordContinue(entry){
  continueList=continueList.filter(c=>c.path!==entry.path);
  continueList.unshift(Object.assign({progress:0,ts:Date.now()},entry));
  saveContinue();MemberCard.note(entry.kind,entry.id,entry.title);
}
let watchlist=[]; try{watchlist=JSON.parse(localStorage.getItem("tf-watchlist")||"[]")}catch(e){}
fetch("/api/watchlist").then(r=>r.json()).then(j=>{
  if(Array.isArray(j.watchlist)){
    const merged=[...new Set([...j.watchlist,...watchlist])];
    if(merged.length!==watchlist.length||merged.some((x,i)=>x!==watchlist[i])){
      watchlist=merged;
      localStorage.setItem("tf-watchlist",JSON.stringify(watchlist));
      post("/api/watchlist",{watchlist:watchlist}).catch(()=>{});
      if(typeof renderNav==="function")renderNav();
    }
  }}).catch(()=>{});
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// the right mouse button: copy and paste where there is text, nothing anywhere else. A phone keeps its own
if(!/Android|iPhone|iPad/i.test(navigator.userAgent))document.addEventListener("contextmenu",e=>{const t=e.target,f=t.closest&&t.closest('textarea,[contenteditable=""],[contenteditable=true],input:not([type=range],[type=checkbox],[type=radio],[type=button],[type=color],[type=file])'),s=getSelection();if(!f&&!(s&&!s.isCollapsed&&s.containsNode(t,true)))e.preventDefault()});
function toast(msg){if(typeof uiSound==="function")uiSound("pop");const t=$("toast");t.textContent=msg;t.style.display="block";clearTimeout(t._h);t._h=setTimeout(()=>t.style.display="none",3400)}
const TF_TOKEN="__TF_TOKEN__";async function post(path,body){const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json","X-TF-Token":TF_TOKEN},body:JSON.stringify(body||{})});return r.json()}
function setTheme(name,save=true){
  if(!THEME_LIST.some(t=>t[0]===name))name="graphite";
  document.documentElement.dataset.theme=name;document.documentElement.toggleAttribute("data-pale",/^(odyssey|mastersystem|wiiu)$/.test(name));
  try{realLoad(name)}catch(e){}   // not ready yet at the very start; loaded there by itself
  document.querySelectorAll("#nav .pilled").forEach(b=>b.classList.remove("pilled"));
  requestAnimationFrame(()=>{if($("navScroll"))navPill(true)});
  localStorage.setItem("tf-theme",name);
  document.querySelectorAll("#themes button").forEach(b=>b.classList.toggle("active",b.dataset.theme===name));
  if(save)post("/api/config",{theme:name}).catch(()=>{});
  if(typeof applyCustomColors==="function")applyCustomColors();
  let st=$("conStripe");if(!st){st=document.createElement("div");st.id="conStripe";st.setAttribute("aria-hidden","true");document.body.appendChild(st)}
  sceneStart();
  if(typeof consoleLook==="function")consoleLook();
  try{ipSync()}catch(e){}   // at the very start the icons are not there yet; the library asks for them
}
// ---- the moving background: one small canvas behind everything, drawn softly
// and slowly, and stopped whenever something else needs the graphics card.
var scene=null,sceneTimer=0;
function sceneOn(){return localStorage.getItem("tf-bgmove")!=="0"}
// asked at the very start too, before the 3D part of the app is there
function sceneLow(){const g=k=>localStorage.getItem(k),q=g("tf-3dq")||"auto";return (q==="auto"?g("tf-3dauto"):q==="custom"?g("tf-3dbase"):q)==="low"}
function sceneBusy(){
  if(document.hidden||!document.hasFocus()||document.documentElement.classList.contains("dawn-on"))return true;
  for(const v of document.querySelectorAll("video"))if(!v.paused&&v.readyState>2&&v.offsetWidth>420&&!(v.closest(".reel")&&ampFramed()))return true; // beside a framed clip it is seen, and moves on
  return false;
}
const SCENES={ // haze colors, what drifts, its colors, how many
  odyssey:[["255,255,255","255,255,255"],"pong",["27,25,22"],1],
  channelf:[["242,193,46","120,60,20"],"dust",["242,193,46"],26],
  atari2600:[["240,122,30","120,40,10"],"bars",["240,122,30"],1],
  odyssey2:[["255,180,0","90,100,120"],"stars",["255,210,120"],40],
  intellivision:[["224,171,60","90,50,10"],"sparks",["240,200,105"],22],
  colecovision:[["74,168,255","255,74,61"],"stars",["255,255,255","255,154,46","74,212,106"],60],
  vectrex:[["90,160,255","60,110,220"],"vector",["200,230,255"],70],
  atari5200:[["255,138,42","74,160,255"],"stars",["255,255,255","255,176,102"],50],
  mastersystem:[["255,255,255","255,255,255"],"motes",["212,19,31"],6],
  atari7800:[["255,255,255","180,190,200"],"stars",["40,50,60"],20],
  turbografx:[["255,106,26","140,50,10"],"embers",["255,140,60"],34],
  lynx:[["255,178,30","90,100,110"],"dust",["255,207,102"],30],
  neogeo:[["232,194,82","120,90,20"],"sparks",["244,216,120"],34],
  cdi:[["90,160,255","30,60,140"],"waves",["111,177,255","60,110,210"],3],
  threedo:[["226,50,50","47,120,240"],"blobs",["226,50,50","242,182,50","47,120,240"],9],
  jaguar:[["208,18,27","90,6,10"],"embers",["255,60,50"],36],
  virtualboy:[["255,20,10","120,5,0"],"vector",["255,32,24"],60],
  ngpc:[["120,200,255","60,110,180"],"bubbles",["200,236,255"],22],
  wonderswan:[["255,255,255","143,214,255"],"ribbons",["255,255,255","143,214,255","190,210,255"],3],
  ngage:[["120,160,190","60,90,120"],"dust",["159,232,154"],24],
  ps3:[["150,180,230","40,60,110"],"xmb",["255,255,255"],6],
  wiiu:[["255,255,255","95,216,248"],"motes",["0,165,211"],9],
  ps4:[["90,160,255","0,60,180"],"xmb",["190,220,255"],6],
  xboxone:[["29,177,29","10,60,10"],"dust",["120,220,120"],26],
  ps5:[["120,160,255","255,255,255"],"shapes",["255,255,255","190,210,255","160,190,255","230,238,255"],12],
  xboxseries:[["155,240,11","16,124,16"],"fireflies",["190,250,90"],20],
  steamdeck:[["26,159,255","30,60,110"],"dust",["160,210,255"],30],
  graphite:[["92,128,176","58,112,124"],"dust",["190,208,235"],34],
  midnight:[["60,104,220","40,60,160"],"stars",["214,226,255","150,184,255"],90],
  crimson:[["190,34,60","110,20,50"],"embers",["255,96,84","255,160,120"],40],
  emerald:[["24,150,94","16,96,110"],"aurora",["34,201,124","60,220,190"],3],
  dragon:[["224,112,20","140,54,8"],"sparks",["255,190,70","255,130,30"],44],
  teal:[["20,150,162","10,90,120"],"bubbles",["150,236,244"],26],
  ocean:[["40,150,200","16,80,140"],"waves",["56,182,227","30,120,180"],3],
  forest:[["70,130,50","30,84,50"],"fireflies",["206,255,120","255,232,130"],26],
  sunset:[["230,96,50","150,40,90"],"sun",["255,150,80"],1],
  monochrome:[["150,150,150","90,90,90"],"dust",["255,255,255"],34],
  light:[["120,158,210","120,190,196"],"motes",["96,130,190","90,170,180"],12],
  dreamcast:[["240,130,60","130,170,214"],"swirl",["226,87,26"],3],
  playstation:[["255,255,255","120,120,128"],"shapes",["0,132,108","200,40,60","52,80,180","176,72,138"],12],
  gamecube:[["104,84,214","60,44,150"],"cubes",["138,120,240"],11],
  nes:[["150,146,138","200,120,120"],"pixsky",["255,255,255","120,116,112","181,18,27"],11],
  snes:[["150,138,216","190,180,232"],"mode7",["91,75,171"],1],
  n64:[["190,196,214","60,96,200"],"n64s",["255,255,255"],9],
  wii:[["110,210,240","190,214,224"],"channels",["52,190,237"],1],
  switch:[["10,185,230","255,60,75"],"joy",["10,185,230","255,60,75"],26],
  switch2:[["53,182,221","255,122,92"],"arcs",["53,182,221","255,122,92"],5],
  gb:[["120,140,70","160,176,100"],"lcd",["71,84,47"],9],
  gbc:[["190,90,230","90,60,190"],"blobs",["224,48,95","138,79,208","121,200,41","247,198,0","31,155,215"],14],
  gba:[["100,80,240","60,170,220"],"ribbons",["157,147,255","95,208,230","224,110,200"],4],
  ds:[["130,170,220","190,200,214"],"touch",["23,102,184"],5],
  n3ds:[["60,170,184","220,120,120"],"depth",["15,143,156","196,22,28"],15],
  genesis:[["170,30,36","120,90,30"],"speed",["255,74,66","224,176,74","246,243,238"],34],
  gamegear:[["40,90,190","120,40,40"],"rgbflow",["226,35,26","25,161,95","30,111,208"],3],
  saturn:[["50,90,190","70,80,120"],"planet",["95,149,255","200,208,224"],70],
  ps2:[["30,60,190","80,50,190"],"ps2menu",["90,160,255","138,107,255","255,90,120","110,240,170"],6],
  psp:[["120,210,255","10,60,150"],"xmb",["235,248,255"],7],
  vita:[["110,240,220","100,120,255"],"bubbles",["150,210,255","143,224,230"],20],
  xbox:[["70,150,20","30,80,10"],"orb",["143,221,58"],16],
  xbox360:[["255,255,255","255,255,255"],"rings",["106,170,30","140,150,138"],5],
  arcade:[["255,45,149","60,40,220"],"synth",["255,63,160","25,211,255"],60]};
function sceneStart(){
  clearTimeout(sceneTimer);
  const name=document.documentElement.dataset.theme,def=SCENES[name];
  let c=$("scene");
  if(!sceneOn()||!def){if(c)c.remove();scene=null;document.documentElement.classList.remove("scene-on");return}
  if(!c){c=document.createElement("canvas");c.id="scene";c.setAttribute("aria-hidden","true");document.body.prepend(c)}
  document.documentElement.classList.add("scene-on");
  const R=Math.random;
  scene={c,g:c.getContext("2d"),name,def,t:R()*40,last:0,n:0,p:Array.from({length:def[3]},(_,i)=>({i,x:R(),y:R(),z:.35+R()*.65,s:R()*6.28,v:.6+R()*.8,k:i%def[2].length}))};
  sceneDraw(0);
  if(!matchMedia("(prefers-reduced-motion:reduce)").matches)sceneTick();
}
function sceneTick(){
  clearTimeout(sceneTimer);if(!scene)return;
  if(sceneBusy()){scene.last=0;sceneTimer=setTimeout(sceneTick,700);return}
  // as many pictures as the screen shows; where that is too much for the PC, about 30 a second
  const S=scene;requestAnimationFrame(now=>{if(scene!==S)return;const ms=S.last?now-S.last:0;S.last=now;if(S.calm&&now>S.calm)S.calm=S.avg=0;if(ms&&ms<400&&!S.calm){S.avg=(S.avg||16)*.985+ms*.015;if(S.avg>27)S.calm=now+4000*(S.slow=(S.slow||.5)*2)}sceneDraw(Math.min(.1,ms/1000));if(S.calm)sceneTimer=setTimeout(sceneTick,22);else sceneTick()});
}
function sceneDraw(dt){
  const S=scene,{c,g,def,p}=S,k=sceneLow()?.6:Math.min(def[1]==="n64s"?2:1,devicePixelRatio||1),W=Math.round(innerWidth*k),H=Math.round(innerHeight*k);
  if(c.width!==W||c.height!==H){c.width=W;c.height=H}
  S.t+=dt;S.n++;const t=S.t,kind=def[1],col=def[2],u=Math.min(W,H)/100,pale=PALE.includes(S.name);
  g.clearRect(0,0,W,H);
  const haze=(x,y,r,rgb,a)=>{const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,`rgba(${rgb},${a})`);q.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)};
  const A=pale?.34:.30;
  haze(W*(.84+.10*Math.sin(t*.11)),H*(-.02+.10*Math.cos(t*.09)),W*.62,def[0][0],A);
  haze(W*(.02+.09*Math.cos(t*.08)),H*(.36+.14*Math.sin(t*.10)),W*.52,def[0][1],A);
  haze(W*(.60+.14*Math.sin(t*.07+2)),H*(1.10+.06*Math.cos(t*.12)),W*.56,def[0][0],A*.8);
  const dot=(x,y,r,rgb,a)=>{g.fillStyle=`rgba(${rgb},${a})`;g.beginPath();g.arc(x,y,r,0,6.2832);g.fill()};
  const glow=(x,y,r,rgb,a)=>{const q=g.createRadialGradient(x,y,0,x,y,r*4);q.addColorStop(0,`rgba(${rgb},${a})`);q.addColorStop(.25,`rgba(${rgb},${a*.35})`);q.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=q;g.fillRect(x-r*4,y-r*4,r*8,r*8)};
  const wrap=v=>((v%1)+1)%1;
  if(kind==="aurora"){
    for(const o of p){g.beginPath();const y0=H*(.16+.15*o.i);for(let x=0;x<=W;x+=W/40)g.lineTo(x,y0+Math.sin(x/W*5+t*.22*o.v+o.s)*H*.07+Math.sin(x/W*11-t*.15+o.s)*H*.025);
      for(let x=W;x>=0;x-=W/40)g.lineTo(x,y0+H*.34+Math.sin(x/W*4+t*.17+o.s)*H*.06);g.closePath();
      const q=g.createLinearGradient(0,y0-H*.08,0,y0+H*.36);q.addColorStop(0,`rgba(${col[o.k]},0)`);q.addColorStop(.25,`rgba(${col[o.k]},.13)`);q.addColorStop(1,`rgba(${col[o.k]},0)`);g.fillStyle=q;g.fill()}
  }else if(kind==="waves"){
    for(const o of p){g.beginPath();g.moveTo(0,H);const y0=H*(.70+.10*o.i);for(let x=0;x<=W+1;x+=W/50)g.lineTo(x,y0+Math.sin(x/W*(6+o.i*2)+t*(.35+.12*o.i)*(o.i%2?-1:1)+o.s)*H*.028+Math.sin(x/W*13+t*.3+o.s)*H*.008);
      g.lineTo(W,H);g.closePath();const q=g.createLinearGradient(0,y0-H*.04,0,H);q.addColorStop(0,`rgba(${col[o.k]},.17)`);q.addColorStop(1,`rgba(${col[o.k]},.03)`);g.fillStyle=q;g.fill()}
  }else if(kind==="sun"){
    const x=W*.72,y=H*(.80+.02*Math.sin(t*.12)),r=H*.27,q=g.createLinearGradient(0,y-r,0,y+r);q.addColorStop(0,"rgba(255,190,90,.34)");q.addColorStop(1,"rgba(235,60,90,.10)");
    haze(x,y,r*2.4,col[0],.20);g.save();g.beginPath();g.arc(x,y,r,0,6.2832);g.clip();g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);g.globalCompositeOperation="destination-out";g.fillStyle="rgba(0,0,0,.75)";
    for(let i=0;i<7;i++){const f=(i+wrap(t*.05))/7;g.fillRect(x-r,y-r*.1+f*r*1.1,r*2,1+f*u*2.4)}g.restore();
  }else if(kind==="swirl"){
    const spiral=(x,y,r,rot,a)=>{const N=150,turn=2.35*6.2832,pts=s=>{for(let i=0;i<=N;i++){const j=s>0?i:N-i,f=j/N,an=rot+f*turn,rad=r*Math.pow(f,.92),w=r*.075*Math.sin(Math.min(1,f*1.25)*Math.PI*.62)*(f>.86?(1-f)/.14:1);g.lineTo(x+Math.cos(an)*(rad+s*w),y+Math.sin(an)*(rad+s*w))}};
      g.beginPath();pts(1);pts(-1);g.closePath();g.fillStyle=`rgba(${col[0]},${a})`;g.fill()};
    spiral(W*.80,H*.56,H*.46,-t*.16,.20);spiral(W*.30,H*.92,H*.20,-t*.22+2,.11);spiral(W*.40,H*.14,H*.12,-t*.26+4,.09);
  }else if(kind==="shapes"){
    g.lineJoin="round";for(const o of p){const x=wrap(o.x+Math.sin(t*.05*o.v+o.s)*.04)*W,y=(wrap(o.y-t*.012*o.v)*1.24-.12)*H,r=u*(2.2+3.6*o.z),a=.10+.17*o.z;
      g.save();g.translate(x,y);g.rotate(Math.sin(t*.16*o.v+o.s)*.5);g.strokeStyle=`rgba(${col[o.k]},${a})`;g.lineWidth=Math.max(1.2,r*.17);g.beginPath();
      if(o.k===0){g.moveTo(0,-r);g.lineTo(r*.9,r*.62);g.lineTo(-r*.9,r*.62);g.closePath()}else if(o.k===1)g.arc(0,0,r*.86,0,6.2832);
      else if(o.k===2){g.moveTo(-r*.72,-r*.72);g.lineTo(r*.72,r*.72);g.moveTo(r*.72,-r*.72);g.lineTo(-r*.72,r*.72)}else g.rect(-r*.76,-r*.76,r*1.52,r*1.52);
      g.stroke();g.restore()}
  }else if(kind==="cubes"){
    const F=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]];
    for(const o of p){const x=wrap(o.x+Math.sin(t*.04+o.s)*.03)*W,y=(wrap(o.y-t*.010*o.v)*1.3-.15)*H,r=u*(2.4+5.2*o.z),a=t*.22*o.v+o.s,b=t*.15*o.v+o.s*2,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
      const v=[];for(let i=0;i<8;i++){const X=i&1?1:-1,Y=i&2?1:-1,Z=i&4?1:-1,x1=X*ca+Z*sa,z1=Z*ca-X*sa;v.push([x1,Y*cb-z1*sb,z1*cb+Y*sb])}
      for(const f of F){const m=f.map(i=>v[i]),nx=(m[0][0]+m[2][0])/2,ny=(m[0][1]+m[2][1])/2,nz=(m[0][2]+m[2][2])/2;if(nz<=0)continue;
        const lit=Math.max(0,(-ny*.7-nx*.35+nz*.55)),l=.45+.55*lit;g.beginPath();for(const q of m)g.lineTo(x+q[0]*r,y+q[1]*r);g.closePath();
        g.fillStyle=`rgba(${Math.round(138*l)},${Math.round(120*l)},${Math.round(246*l)},${.13+.20*o.z*l})`;g.fill();g.strokeStyle=`rgba(190,178,255,${.10+.12*o.z})`;g.lineWidth=1;g.stroke()}}
  }else if(SCENE_DRAW[kind]){
    SCENE_DRAW[kind]({g,W,H,u,t,dt,p,col,haze,dot,glow,wrap,pale,rr:(x,y,w,h,r)=>{g.beginPath();g.roundRect(x,y,w,h,r)}});
  }else for(const o of p){
    const rgb=col[o.k];let x=o.x,y=o.y;
    if(kind==="stars"){x=wrap(o.x+t*.0012*o.v);dot(x*W,y*H*.96,u*(.10+.17*o.z),rgb,(.25+.55*o.z)*(.55+.45*Math.sin(t*(.6+o.v)+o.s)))}
    else if(kind==="embers"||kind==="sparks"){const up=kind==="sparks"?.075:.035;y=1.06-wrap(o.y+t*up*o.v)*1.12;x=o.x+Math.sin(t*.5*o.v+o.s)*.018;const a=Math.max(0,Math.min(1,y*1.5))*(.35+.4*o.z);
      if(kind==="sparks"){g.strokeStyle=`rgba(${rgb},${a*.8})`;g.lineWidth=u*.16*o.z+.5;g.beginPath();g.moveTo(x*W,y*H);g.lineTo(x*W,y*H+u*(1.2+3*o.z));g.stroke()}glow(x*W,y*H,u*(.22+.3*o.z),rgb,a)}
    else if(kind==="bubbles"){y=1.08-wrap(o.y+t*.022*o.v)*1.16;x=o.x+Math.sin(t*.5*o.v+o.s)*.012;const r=u*(.5+2*o.z*o.z);g.strokeStyle=`rgba(${rgb},${.14+.20*o.z})`;g.lineWidth=1;g.beginPath();g.arc(x*W,y*H,r,0,6.2832);g.stroke();dot(x*W-r*.35,y*H-r*.35,r*.16,rgb,.35)}
    else if(kind==="fireflies"){x=wrap(o.x+Math.sin(t*.13*o.v+o.s)*.07);y=o.y+Math.cos(t*.17*o.v+o.s*2)*.06;glow(x*W,y*H,u*(.3+.28*o.z),rgb,Math.max(0,Math.sin(t*.8*o.v+o.s))*.75)}
    else if(kind==="motes"){x=wrap(o.x+t*.004*o.v);y=o.y+Math.sin(t*.12*o.v+o.s)*.05;haze(x*W,y*H,u*(9+12*o.z),rgb,.10)}
    else{x=wrap(o.x+t*.004*o.v+Math.sin(t*.2+o.s)*.01);y=wrap(o.y-t*.005*o.v);dot(x*W,y*H,u*(.10+.16*o.z),rgb,(.10+.26*o.z)*(.6+.4*Math.sin(t*.5*o.v+o.s)))}
  }
}
// One moving picture for each console, all drawn here from simple shapes.
// A floor that runs to the horizon: y0 where it starts, sp how fast.
function sceneFloor(o,y0,rgb,a,sp,n=11){
  const {g,W,H,t,wrap}=o;g.lineWidth=1.2;
  for(let i=0;i<n;i++){const f=Math.pow((i+wrap(t*sp))/n,2.4);g.strokeStyle=`rgba(${rgb},${a*Math.min(1,f*5)})`;g.beginPath();g.moveTo(0,y0+(H-y0)*f);g.lineTo(W,y0+(H-y0)*f);g.stroke()}
  const q=g.createLinearGradient(0,y0,0,H);q.addColorStop(0,`rgba(${rgb},0)`);q.addColorStop(.35,`rgba(${rgb},${a})`);q.addColorStop(1,`rgba(${rgb},${a})`);g.strokeStyle=q;
  for(let i=-14;i<=14;i++){g.beginPath();g.moveTo(W/2+i*W*.03,y0);g.lineTo(W/2+i*W*.21,H);g.stroke()}
}
const PIX={cloud:["....####......","..########.##.","##############",".############."],star:["..#..",".###.","#####",".###.","..#.."],block:["####","####","####","####"],hill:["......##......","....######....","..##########..","##############"]};
const PIECES=[["####"],["##","##"],[".#.","###"],["##.",".##"],["#..","###"]];
// the N, drawn live on a small card of its own: every picture is a new one, so it turns without a step
function nLive(){
  if(nLive.c)return nLive.c;const c=document.createElement("canvas"),g=c.getContext("webgl2",{antialias:true,alpha:true,premultipliedAlpha:true});nLive.c={c,g};if(!g)return nLive.c;
  c.addEventListener("webglcontextlost",e=>{e.preventDefault();nLive.c=null});
  const sh=(t,x)=>{const q=g.createShader(t);g.shaderSource(q,x);g.compileShader(q);return q},p=g.createProgram();
  g.attachShader(p,sh(g.VERTEX_SHADER,`#version 300 es
layout(location=0) in vec3 a;layout(location=1) in vec3 n;layout(location=2) in vec3 c;uniform vec4 O;uniform vec4 R;uniform vec2 S;out vec3 N,C,P;
void main(){vec3 q=vec3(R.x*a.x+R.y*a.z,a.y,-R.y*a.x+R.x*a.z),m=vec3(R.x*n.x+R.y*n.z,n.y,-R.y*n.x+R.x*n.z);float cp=.913,sp=.408;q=vec3(q.x,cp*q.y-sp*q.z,sp*q.y+cp*q.z);m=vec3(m.x,cp*m.y-sp*m.z,sp*m.y+cp*m.z);
 q.xy=vec2(R.z*q.x-R.w*q.y,R.w*q.x+R.z*q.y);m.xy=vec2(R.z*m.x-R.w*m.y,R.w*m.x+R.z*m.y);float w=1.-q.z*.105;N=m;C=c;P=q;gl_Position=vec4((O.xy*w+vec2(q.x,-q.y)*O.z)*S,(O.w-q.z*.012)*w,w);}`));
  g.attachShader(p,sh(g.FRAGMENT_SHADER,`#version 300 es
precision highp float;in vec3 N,C,P;uniform vec2 F;out vec4 o;
void main(){vec3 n=normalize(N),l=normalize(vec3(-.45,.75,.62)),v=vec3(0.,0.,1.);float d=max(dot(n,l),0.),s=pow(max(dot(n,normalize(l+v)),0.),38.);vec3 c=C*(.50+.85*d)+vec3(.30)*s*.5+C*.25*max(n.y,0.);c=c/(1.+max(c-.8,0.)*.6);c=pow(c,vec3(1./2.2));c=mix(c,vec3(.335,.36,.44),F.x);o=vec4(c*F.y,F.y);}`));
  g.linkProgram(p);const V=[],I=[];for(const [col,v,ix] of nFaces()){const o=V.length/9;for(let i=0;i<v.length;i+=11)V.push(...v.slice(i,i+6),...col);for(const k of ix)I.push(k+o)}
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(V),g.STATIC_DRAW);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint16Array(I),g.STATIC_DRAW);
  [0,1,2].forEach(k=>{g.enableVertexAttribArray(k);g.vertexAttribPointer(k,3,g.FLOAT,false,36,k*12)});g.useProgram(p);g.enable(g.DEPTH_TEST);
  return Object.assign(nLive.c,{n:I.length,u:Object.fromEntries(["O","R","S","F"].map(k=>[k,g.getUniformLocation(p,k)]))})}
const SCENE_DRAW={
  ps2menu(o){if(window.ps2Menu)ps2Menu.draw(o)},
  // two paddles and a ball, as on the very first one
  pong(o){const {g,W,H,t}=o,s=H*.026,tri=x=>{x=((x%2)+2)%2;return x<1?x:2-x},bx=W*(.20+.72*tri(t*.16)),by=H*(.10+.76*tri(t*.23+.3)),c="rgba(27,25,22,.20)";g.fillStyle=c;g.fillRect(W*.17,by*.8+H*.05,s,s*4.6);g.fillRect(W*.94,by*.9+H*.02,s,s*4.6);g.fillRect(bx,by,s,s);for(let y=0;y<H*.62;y+=s*2.400)g.fillRect(W*.56,y,s*.4,s*1.300)},
  // bands of color that drift down, one line at a time
  bars(o){const {g,W,H,t}=o,c=["200,16,46","240,122,30","246,199,0","58,166,85","42,111,201"],h=H*.016;for(let k=0;k<3;k++){const y=Math.round(((t*.018+k*.37)%1.200-.1)*H/3)*3;c.forEach((q,i)=>{g.fillStyle=`rgba(${q},.20)`;g.fillRect(0,y+i*h,W,h-1)})}},
  // lines of light coming at you
  vector(o){const {g,W,H,t,p,col}=o,cx=W*.6,cy=H*.46;g.lineWidth=1.200;for(const q of p){const f=((q.y+t*.06*q.v)%1+1)%1,a=q.x*6.2832,r=f*f*Math.hypot(W,H)*.62,l=6+r*.07;g.strokeStyle=`rgba(${col[0]},${.75*f})`;g.beginPath();g.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);g.lineTo(cx+Math.cos(a)*(r+l),cy+Math.sin(a)*(r+l));g.stroke()}for(let k=0;k<4;k++){const f=((t*.05+k/4)%1),s=f*f*W*.75,a=t*.10+k;g.strokeStyle=`rgba(${col[0]},${.42*f*(1-f)*3})`;g.beginPath();for(let i=0;i<=4;i++){const b=a+i*1.5708;g.lineTo(cx+Math.cos(b)*s,cy+Math.sin(b)*s*.7)}g.stroke()}},
  pixsky(o){const {g,W,H,u,t,p,col}=o,s=Math.max(2,Math.round(u*1.15)),art=(rows,x,y,c)=>{g.fillStyle=c;rows.forEach((r,j)=>{for(let i=0;i<r.length;i++)if(r[i]==="#")g.fillRect(x+i*s,y+j*s,s,s)})};
    // everything moves a whole pixel at a time, like it had to
    for(const q of p){const star=q.i%4===3,x=Math.round((o.wrap(q.x-t*.008*q.v)*1.3-.15)*W/s)*s,y=Math.round(q.y*H*.66/s)*s;
      if(star){if(Math.floor(t*1.4+q.s)%3)art(PIX.star,x,y,`rgba(${col[2]},.22)`)}else{art(PIX.cloud,x+s,y+s,`rgba(${col[1]},.16)`);art(PIX.cloud,x,y,`rgba(${col[0]},.8)`)}}
    const gy=H-s*7;for(let i=-1;i<W/(s*26)+1;i++)art(PIX.hill,Math.round((i*26-(t*1.6)%26))*s,gy-s*4,`rgba(${col[1]},.18)`);
    for(let r=0;r<3;r++)for(let x=-1;x<W/(s*8)+1;x++){g.fillStyle=`rgba(${col[1]},${.24-.04*r})`;g.fillRect(Math.round(x*8-((t*4)%8)+(r%2)*4)*s,gy+r*s*2.5,s*7.4,s*2)}},
  mode7(o){const {g,W,H,u,t}=o,y0=H*.6,n=16,sh=t*.35;
    for(let r=0;r<n;r++){const a=Math.pow(r/n,2.1),b=Math.pow((r+1)/n,2.1),f=(r-(sh*3%2)+20);
      for(let c=-9;c<9;c++){if((c+Math.floor(f)+40)%2)continue;const w1=W*(.05+a*.34),w2=W*(.05+b*.34),dx=Math.sin(t*.12)*W*.1*(1-a);g.fillStyle=`rgba(91,75,171,${.03+.13*a})`;g.beginPath();g.moveTo(W/2+c*w1+dx,y0+(H-y0)*a);g.lineTo(W/2+(c+1)*w1+dx,y0+(H-y0)*a);g.lineTo(W/2+(c+1)*w2+dx,y0+(H-y0)*b);g.lineTo(W/2+c*w2+dx,y0+(H-y0)*b);g.fill()}}
    ["226,58,58","240,196,40","58,110,210","46,160,90"].forEach((c,i)=>{const a=i*1.571+t*.14,x=W*.78+Math.cos(a)*u*17,y=H*.3+Math.sin(a)*u*10,r=u*(5.4+Math.sin(a)*1.1);const q=g.createRadialGradient(x-r*.3,y-r*.4,r*.1,x,y,r);q.addColorStop(0,`rgba(${c},.34)`);q.addColorStop(1,`rgba(${c},.16)`);g.fillStyle=q;g.beginPath();g.arc(x,y,r,0,6.2832);g.fill()})},
n64s(o){const {W,H,u,t,p,wrap}=o,L=nLive(),g=L.g;if(!g)return;const z=Math.max(1,Math.min(2,Math.sqrt(1.2e7/(W*H)))),Gw=Math.round(W*z),Gh=Math.round(H*z); // drawn larger and brought down: clean edges
    if(L.c.width!==Gw||L.c.height!==Gh){L.c.width=Gw;L.c.height=Gh}g.viewport(0,0,Gw,Gh);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.uniform2f(L.u.S,2/W,-2/H);const on=Math.min(1,(nLive.t=(nLive.t||0)+o.dt)/1.2);
    [...p].sort((a,b)=>a.z-b.z).forEach((q,i)=>{const x=(wrap(q.x+t*.0035*q.v)*1.24-.12)*W+Math.sin(t*.05+q.s)*.02*W,y=(wrap(q.i*.382+.1-t*.006*q.v)*1.3-.15)*H+Math.sin(t*.5*q.v+q.s)*u*1.4,a=t*.27*q.v*(q.i%2?-1:1)+q.y*6.2832,r=Math.sin(t*.22*q.v+q.s)*.16;
      g.uniform4f(L.u.O,x-W/2,y-H/2,u*(3.4+6.3*q.z*q.z),.9-i*.18);g.uniform4f(L.u.R,Math.cos(a),Math.sin(a),Math.cos(r),Math.sin(r));g.uniform2f(L.u.F,.46*(1-q.z),on);g.drawElements(g.TRIANGLES,L.n,g.UNSIGNED_SHORT,0)});
    o.g.imageSmoothingQuality="high";o.g.drawImage(L.c,0,0,W,H)},
  channels(o){const {g,W,H,u,t,rr}=o,c=5,w=W/(c+.8),h=w*.56;
    for(let r=0;r<5;r++)for(let i=0;i<c;i++){const a=.5+.5*Math.sin(t*.5-(i+r)*.7),x=w*.4+i*w,y=h*.35+r*h*1.16;rr(x+w*.05,y,w*.9,h,h*.16);g.fillStyle=`rgba(255,255,255,${.28+.3*a})`;g.fill();g.strokeStyle=`rgba(52,190,237,${.10+.30*a*a})`;g.lineWidth=1.6;g.stroke()}
    g.beginPath();g.moveTo(0,H);g.lineTo(0,H*.90);g.bezierCurveTo(W*.25,H*(.90+.01*Math.sin(t*.4)),W*.3,H*.80,W*.5,H*.80);g.bezierCurveTo(W*.7,H*.80,W*.75,H*(.90-.01*Math.sin(t*.4)),W,H*.90);g.lineTo(W,H);g.closePath();g.fillStyle="rgba(200,214,222,.42)";g.fill();g.strokeStyle="rgba(52,190,237,.6)";g.lineWidth=2;g.stroke()},
  joy(o){const {g,W,H,u,t,p,col,wrap,rr}=o,k=Math.pow(Math.max(0,Math.sin(t*.35)),6)*u*2.2;
    [[0,-1],[1,1]].forEach(([i,d])=>{const w=u*17,x=i?W-w*.52+k:-w*.48-k,y=H*.14;rr(x,y,w,H*.72,w*.48);const q=g.createLinearGradient(x,y,x,y+H*.72);q.addColorStop(0,`rgba(${col[i]},.34)`);q.addColorStop(1,`rgba(${col[i]},.12)`);g.fillStyle=q;g.fill();o.dot(i?x+w*.26:x+w*.74,y+H*(i?.42:.16),u*2.3,"20,20,24",.45)});
    for(const q of p){const left=q.i%2===0,f=wrap(q.y+t*.03*q.v),x=left?f*W*.55:W-f*W*.55,y=q.x*H;g.fillStyle=`rgba(${col[left?0:1]},${.34*(1-f)*q.z})`;rr(x,y,u*(2+4*q.z),u*.34,u*.17);g.fill()}},
  arcs(o){const {g,W,H,u,t,p,col}=o;g.lineCap="round";for(const q of p){const s=q.i%2,x=s?W*.92:W*.06,y=H*(s?.72:.3),r=u*(16+11*q.i),a=t*.12*(s?-1:1)*q.v+q.s;g.strokeStyle=`rgba(${col[s]},${.26-.03*q.i})`;g.lineWidth=u*(2.4-.3*q.i);g.beginPath();g.arc(x,y,r,a,a+2.1);g.stroke();g.beginPath();g.arc(x,y,r,a+3,a+3.6);g.stroke()}},
  lcd(o){const {g,W,H,u,t,p,wrap}=o,s=Math.max(4,Math.round(u*2.6));
    for(const q of p){const pc=PIECES[q.i%5],x=Math.round(q.x*W/s)*s,y=Math.round((wrap(q.y+t*.018*q.v)*1.3-.2)*H/s)*s;for(let j=0;j<pc.length;j++)for(let i=0;i<pc[j].length;i++)if(pc[j][i]==="#"){g.fillStyle=`rgba(71,84,47,${.12+.16*q.z})`;g.fillRect(x+i*s,y+j*s,s-1,s-1);g.fillStyle=`rgba(71,84,47,${.10+.12*q.z})`;g.fillRect(x+i*s+s*.25,y+j*s+s*.25,s*.5-1,s*.5-1)}}
    g.fillStyle="rgba(60,72,36,.055)";for(let x=0;x<W;x+=3)g.fillRect(x,0,1,H);for(let y=0;y<H;y+=3)g.fillRect(0,y,W,1)},
  blobs(o){const {g,W,H,u,t,p,col,wrap}=o;for(const q of p){const x=(wrap(q.x+Math.sin(t*.06*q.v+q.s)*.05))*W,y=(wrap(q.y-t*.008*q.v)*1.3-.15)*H,r=u*(4+9*q.z),c=col[q.k],w=1+.07*Math.sin(t*.7*q.v+q.s),z=g.createRadialGradient(x-r*.35,y-r*.4,r*.1,x,y,r);z.addColorStop(0,"rgba(255,255,255,.26)");z.addColorStop(.3,`rgba(${c},.17)`);z.addColorStop(.92,`rgba(${c},.24)`);z.addColorStop(1,`rgba(${c},.04)`);g.fillStyle=z;g.beginPath();g.ellipse(x,y,r*w,r/w,q.s,0,6.2832);g.fill()}},
  ribbons(o){const {g,W,H,u,t,p,col}=o;for(const q of p){const pts=[],n=46;for(let i=0;i<=n;i++){const f=i/n;pts.push([f*W,H*(.22+.19*q.i)+Math.sin(f*5+t*.3*q.v+q.s)*H*.10+Math.sin(f*2.2-t*.17+q.s)*H*.07,u*(1.2+5*Math.abs(Math.sin(f*3.6+t*.24+q.s)))])}
      g.beginPath();pts.forEach(z=>g.lineTo(z[0],z[1]-z[2]));pts.reverse().forEach(z=>g.lineTo(z[0],z[1]+z[2]));g.closePath();const l=g.createLinearGradient(0,0,W,0);col.forEach((c,i)=>l.addColorStop(i/2,`rgba(${col[(i+q.i)%3]},.22)`));g.fillStyle=l;g.fill()}},
  touch(o){const {g,W,H,u,t,p,rr}=o,s=u*7.5;g.lineWidth=1;g.strokeStyle="rgba(60,90,140,.10)";for(let x=(t*u*.5)%s-s;x<W;x+=s){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}for(let y=(t*u*.35)%s-s;y<H;y+=s){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
    for(const q of p){const c=t*.16*q.v+q.x*3,f=c%1,k=Math.floor(c)+q.i*7,x=((k*.618)%1)*W,y=((k*.381+q.y)%1)*H;for(let i=0;i<3;i++){const h=f*1.5-i*.16;if(h<=0||h>1)continue;g.strokeStyle=`rgba(23,102,184,${.34*(1-h)})`;g.lineWidth=u*.45*(1-h)+.5;rr(x-u*13*h,y-u*13*h,u*26*h,u*26*h,u*3);g.stroke()}}},
  depth(o){const {g,W,H,u,t,p,rr,wrap}=o;for(const q of [...p].sort((a,b)=>a.z-b.z)){const e=Math.sin(t*.4)*u*1.3*(q.z-.5),x=wrap(q.x+t*.006*q.z*q.v)*1.2*W-W*.1,y=(wrap(q.y-t*.007*q.z)*1.3-.15)*H,s=u*(4+11*q.z);
      for(const [d,c] of [[-e,"196,22,28"],[e,"15,143,156"]]){rr(x+d-s/2,y-s/2,s,s,s*.24);g.fillStyle=`rgba(${c},${.05+.09*q.z})`;g.fill()}rr(x-s/2,y-s/2,s,s,s*.24);g.strokeStyle=`rgba(255,255,255,${.4+.3*q.z})`;g.lineWidth=1.4;g.stroke()}},
  speed(o){const {g,W,H,u,t,p,col,wrap}=o;sceneFloor(o,H*.72,"224,176,74",.20,.55);
    for(const q of p){const f=wrap(q.x-t*(.06+.22*q.z)*q.v),x=f*1.4*W-W*.2,y=q.y*H*.72,l=u*(8+30*q.z),z=g.createLinearGradient(x,0,x+l,0);z.addColorStop(0,`rgba(${col[q.k]},${.10+.30*q.z})`);z.addColorStop(1,`rgba(${col[q.k]},0)`);g.fillStyle=z;g.fillRect(x,y,l,u*(.12+.4*q.z))}},
  rgbflow(o){const {g,W,H,u,t,p,col}=o;for(const q of p){const w=u*9;g.save();g.translate(W*.5,H*.5);g.rotate(-.5);const y=(q.i-1)*w*1.35+Math.sin(t*.2+q.i)*u*3+H*.12,L=Math.hypot(W,H);const z=g.createLinearGradient(-L/2,0,L/2,0),m=.5+.42*Math.sin(t*.32+q.i*.9);z.addColorStop(0,`rgba(${col[q.i]},.05)`);z.addColorStop(m,`rgba(${col[q.i]},.38)`);z.addColorStop(1,`rgba(${col[q.i]},.05)`);g.fillStyle=z;g.beginPath();g.roundRect(-L/2,y-w/2,L,w,w/2);g.fill();g.restore()}},
  planet(o){const {g,W,H,u,t,p,col}=o;for(const q of p)o.dot(o.wrap(q.x+t*.0012*q.v)*W,q.y*H,u*(.10+.17*q.z),"220,230,255",(.2+.5*q.z)*(.6+.4*Math.sin(t*q.v+q.s)));
    const x=W*.76,y=H*.42,r=u*17,tilt=-.36+.03*Math.sin(t*.2);o.haze(x,y,r*2.6,"70,120,240",.26);
    const ring=(a,b)=>{for(let i=0;i<4;i++){g.strokeStyle=`rgba(200,210,230,${.42-.08*i})`;g.lineWidth=u*(1.5-.25*i);g.beginPath();g.ellipse(x,y,r*(1.5+.14*i),r*(.36+.034*i),tilt,a,b);g.stroke()}};
    ring(Math.PI,6.2832);const z=g.createRadialGradient(x-r*.4,y-r*.45,r*.1,x,y,r);z.addColorStop(0,"rgba(160,200,255,.95)");z.addColorStop(.45,"rgba(58,108,220,.92)");z.addColorStop(1,"rgba(12,26,80,.95)");g.fillStyle=z;g.beginPath();g.arc(x,y,r,0,6.2832);g.fill();
    g.save();g.clip();g.translate(x,y);g.rotate(tilt);for(let i=-3;i<4;i++){g.fillStyle=`rgba(210,226,255,${.05+.03*Math.sin(t*.3+i)})`;g.fillRect(-r,i*r*.27,r*2,r*.11)}g.restore();ring(0,Math.PI)},
  towers(o){const {g,W,H,u,t,p,col}=o,cx=W*.5,cy=H*.46,n=7;
    // blocks seen from straight above, reaching up past you
    for(let r=0;r<n;r++)for(let c=0;c<n+3;c++){const a=(c-(n+2)/2)*W*.13,b=(r-(n-1)/2)*H*.2,h=.10+.34*(((c*7+r*13)%9)/9),k=1+h+.03*Math.sin(t*.2+c+r),s=u*3.4,x=cx+a,y=cy+b,X=cx+a*k,Y=cy+b*k,S=s*k,al=.055+.10*h;
      g.fillStyle=`rgba(70,110,230,${al})`;for(const [ex,ey,fx,fy] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]]){g.beginPath();g.moveTo(x+ex*s,y+ey*s);g.lineTo(x+fx*s,y+fy*s);g.lineTo(X+fx*S,Y+fy*S);g.lineTo(X+ex*S,Y+ey*S);g.fill()}
      g.fillStyle=`rgba(150,185,255,${al*1.1})`;g.fillRect(X-S,Y-S,S*2,S*2)}
    for(const q of p){const at=d=>{const a=(t-d)*.22*q.v+q.s;return [cx+Math.cos(a)*W*(.18+.22*q.x)+Math.sin(a*2.3)*W*.05,cy+Math.sin(a*1.4)*H*(.18+.2*q.y)]};for(let i=16;i>=0;i--){const [x,y]=at(i*.09);o.dot(x,y,u*.5*(1-i/18),col[q.k],.5*(1-i/17))}const [x,y]=at(0);o.glow(x,y,u*1.1,col[q.k],.75)}},
  xmb(o){const {g,W,H,t,p}=o;for(const q of p){g.beginPath();const y=H*(.60+.025*q.i),at=f=>y+Math.sin(f*4.4+t*.26*q.v+q.s)*H*.085+Math.sin(f*9-t*.19+q.i)*H*.022;for(let i=0;i<=54;i++)g.lineTo(i/54*W,at(i/54));for(let i=54;i>=0;i--)g.lineTo(i/54*W,at(i/54)+H*(.05+.12*(.5+.5*Math.sin(i/54*3.2+t*.21+q.s))));g.closePath();g.fillStyle="rgba(170,224,255,.10)";g.fill();g.beginPath();for(let i=0;i<=54;i++)g.lineTo(i/54*W,at(i/54));g.strokeStyle="rgba(220,242,255,.30)";g.lineWidth=1;g.stroke()}},
  bubblewave(o){SCENE_DRAW.xmb({...o,p:o.p.slice(0,3)});const {g,W,H,u,t,p,wrap,col}=o;for(const q of p){const x=wrap(q.x+Math.sin(t*.2*q.v+q.s)*.02)*W,y=(1.1-wrap(q.y+t*.014*q.v)*1.2)*H,r=u*(1.4+5*q.z*q.z),z=g.createRadialGradient(x,y-r*.3,r*.2,x,y,r);z.addColorStop(0,`rgba(${col[q.k]},.05)`);z.addColorStop(1,`rgba(${col[q.k]},.30)`);g.fillStyle=z;g.beginPath();g.arc(x,y,r,0,6.2832);g.fill();o.dot(x-r*.35,y-r*.4,r*.16,"255,255,255",.5)}},
  orb(o){const {g,W,H,u,t,p}=o,x=W*.74,y=H*.5,r=u*(13+1.2*Math.sin(t*1.1));
    for(let i=0;i<4;i++){const a=t*.12*(i%2?-1:1)+i,R=u*(24+8*i);g.strokeStyle=`rgba(120,200,50,${.24-.045*i})`;g.lineWidth=u*(1.3-.2*i);for(let k=0;k<3;k++){g.beginPath();g.arc(x,y,R,a+k*2.094,a+k*2.094+1.3);g.stroke()}}
    o.haze(x,y,r*3.4,"130,230,40",.36);g.beginPath();for(let i=0;i<=60;i++){const a=i/60*6.2832,R=r*(1+.10*Math.sin(a*3+t*1.3)+.07*Math.sin(a*5-t*1.9)+.05*Math.sin(a*2+t*.7));g.lineTo(x+Math.cos(a)*R,y+Math.sin(a)*R)}const z=g.createRadialGradient(x-r*.2,y-r*.25,0,x,y,r*1.15);z.addColorStop(0,"rgba(246,255,190,.85)");z.addColorStop(.4,"rgba(160,235,50,.62)");z.addColorStop(1,"rgba(40,110,8,.42)");g.fillStyle=z;g.fill();
    for(const q of p){const f=o.wrap(q.y+t*.05*q.v),a=q.s+t*.1;o.glow(x+Math.cos(a)*u*70*f,y+Math.sin(a)*u*50*f,u*.4*q.z,"150,240,70",.5*(1-f))}},
  rings(o){const {g,W,H,u,t,p}=o,x=W*.78,y=H*.44;for(const q of p){const R=u*(12+10*q.i),a=t*.16*(q.i%2?-1:1)*q.v+q.s;g.strokeStyle="rgba(120,132,118,.13)";g.lineWidth=u*3.4;g.beginPath();g.arc(x,y,R,0,6.2832);g.stroke();g.strokeStyle=`rgba(112,180,30,${.36-.045*q.i})`;g.beginPath();g.arc(x,y,R,a,a+1.571);g.stroke()}
    g.beginPath();g.moveTo(0,H);for(let i=0;i<=40;i++)g.lineTo(i/40*W,H*(.84+.05*Math.sin(i/40*4+t*.2)));g.lineTo(W,H);g.fillStyle="rgba(120,190,40,.12)";g.fill()},
  synth(o){const {g,W,H,u,t,p,col}=o,y0=H*.62;for(const q of p)o.dot(q.x*W,q.y*y0,u*(.10+.14*q.z),"255,255,255",(.2+.5*q.z)*(.5+.5*Math.sin(t*q.v*1.4+q.s)));
    const x=W*.5,r=H*.25,y=y0-r*.25;o.haze(x,y,r*2.4,col[0],.22);g.save();g.beginPath();g.rect(0,0,W,y0);g.clip();const z=g.createLinearGradient(0,y-r,0,y+r);z.addColorStop(0,"rgba(255,214,90,.62)");z.addColorStop(.6,"rgba(255,63,160,.55)");z.addColorStop(1,"rgba(150,40,220,.4)");for(let i=0;i<9;i++){const a=y-r+i*r*2/9;g.save();g.beginPath();g.rect(0,a,W,r*2/9*(i<3?1:1-(i-2)*.09));g.clip();g.fillStyle=z;g.beginPath();g.arc(x,y,r,0,6.2832);g.fill();g.restore()}g.restore();
    sceneFloor(o,y0,col[0],.42,.38,13);g.strokeStyle=`rgba(${col[1]},.75)`;g.lineWidth=1.6;g.beginPath();g.moveTo(0,y0);g.lineTo(W,y0);g.stroke()}
};
// ---- the art of the cover you point at, soft and dim behind the page
var abTimer=0,abAt=null,abTop=0;
function artBackOn(){return localStorage.getItem("tf-artback")!=="0"}
function abArt(card){
  let best=null,area=0;
  for(const i of card.querySelectorAll("img")){
    if(!i.complete||i.naturalWidth<90||i.closest(".badge,.bmark,.cb-marq"))continue;
    const a=i.naturalWidth*i.naturalHeight*(/\/(poster|gameart|boxfront|game-poster|posters)/.test(i.src)?4:1);if(a>area){area=a;best=i}}
  return best&&(best.currentSrc||best.src);
}
function artBackHide(wait){
  clearTimeout(abTimer);abTimer=setTimeout(()=>{abAt=null;const w=$("artback");if(w)w.classList.remove("on");document.documentElement.classList.remove("art-on")},wait);
}
function artBackShow(card){
  clearTimeout(abTimer);
  abTimer=setTimeout(()=>{
    const src=card.isConnected&&abArt(card);if(!src||src===abAt)return;
    let w=$("artback");if(!w){w=document.createElement("div");w.id="artback";w.setAttribute("aria-hidden","true");w.innerHTML="<i></i><i></i>";document.body.prepend(w)}
    // small and already soft before it is stretched, so it costs the graphics card next to nothing
    const im=new Image();im.onload=()=>{
      const c=document.createElement("canvas");c.width=48;c.height=30;const x=c.getContext("2d"),k=Math.max(48/im.width,30/im.height);x.filter="blur(1.5px) saturate(1.35)";x.drawImage(im,(48-im.width*k)/2,(30-im.height*k)*.3,im.width*k,im.height*k);
      let u;try{u=c.toDataURL("image/jpeg",.8)}catch(e){return}
      abTop^=1;const a=w.children[abTop],b=w.children[abTop^1];a.style.backgroundImage=`url(${u})`;a.classList.add("on");b.classList.remove("on");w.classList.add("on");document.documentElement.classList.add("art-on");abAt=src};
    im.src=src},abAt?90:200);
}
document.addEventListener("pointerover",e=>{
  if(!artBackOn()||document.documentElement.classList.contains("dawn-on"))return;
  const c=e.target.closest&&e.target.closest(".card");if(c)artBackShow(c);else if(abAt||abTimer)artBackHide(420);
});
document.addEventListener("focusin",e=>{const c=artBackOn()&&e.target.closest&&e.target.closest(".card");if(c&&e.target.matches(":focus-visible"))artBackShow(c)});
document.addEventListener("pointerleave",()=>artBackHide(420));
