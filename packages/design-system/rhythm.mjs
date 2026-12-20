// Palma Celestial: original outline icon geometry, 24 x 24.
export const sunrise="M3 17H21 M6 20H18 M6 17A6 6 0 0 1 18 17 M12 3V7 M4 8L6 10 M20 8L18 10 M2 13H5 M19 13H22";
export const sun="M12 7A5 5 0 1 1 11.999 7Z M12 2V4 M12 20V22 M2 12H4 M20 12H22 M5 5L6.5 6.5 M17.5 17.5L19 19 M19 5L17.5 6.5 M6.5 17.5L5 19";
export const moonPaths=Object.freeze(["M12 3A9 9 0 1 1 11.999 3Z","M12 3A9 9 0 0 1 12 21A5.5 9 0 0 0 12 3Z","M12 3A9 9 0 0 1 12 21Z","M12 3A9 9 0 0 1 12 21A5.5 9 0 0 1 12 3Z","M12 3A9 9 0 1 1 11.999 3Z","M12 3A9 9 0 0 0 12 21A5.5 9 0 0 0 12 3Z","M12 3A9 9 0 0 0 12 21Z","M12 3A9 9 0 0 0 12 21A5.5 9 0 0 1 12 3Z"]);
export const moonNames=Object.freeze(["מולד","סהר מתמלא","רבע ראשון","ירח מתמלא","ירח מלא","ירח מתמעט","רבע אחרון","סהר מתמעט"]);
// Approximate mean lunar age, for decorative UI only. Not an ephemeris.
// NASA phase catalog: new moon 2000-01-06 18:14 UTC; mean month 29.530588 days.
export function lunarPhase(date){const cycles=(date.getTime()-Date.UTC(2000,0,6,18,14))/(86400000*29.530588);return ((Math.round(cycles*8)%8)+8)%8;}
export function rhythm(date=new Date()){
 const h=date.getHours(),phase=lunarPhase(date);
 const period=h>=5&&h<11?"morning":h>=11&&h<17?"day":h>=17&&h<22?"evening":"night";
 const isMoon=period==="evening"||period==="night";
 return {period,phase,label:period==="evening"?"הערב":period==="night"?"הלילה":"היום",title:period==="evening"?"הערב שלך":period==="night"?"הלילה שלך":"היום שלך",path:isMoon?moonPaths[phase]:period==="morning"?sunrise:sun,dashed:isMoon&&phase===0};
}
