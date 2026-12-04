"use strict";

(function () {
  const styleGroups = {
    "Ohne Styling": {none:"Ohne Accessoire"},
    "Frisuren": {hair:"Locken",mohawk:"Irokesenschnitt",buzz:"Kurzhaar",sidepart:"Seitenscheitel",bob:"Bob",bun:"Dutt",ponytail:"Pferdeschwanz"},
    "Hüte und Mützen": {hat:"Hut",crown:"Krone",cap:"Basecap",beanie:"Strickmütze",beret:"Baskenmütze",topHat:"Zylinder",
      bucket:"Fischerhut",wizard:"Zauberhut",helmet:"Schutzhelm",santa:"Winterzipfelmütze"},
    "Brillen und Gesicht": {monocle:"Monokel",glasses:"Runde Brille",sunglasses:"Sonnenbrille",squareGlasses:"Eckige Brille",
      goggles:"Schutzbrille",visor:"Visier",eyePatch:"Augenklappe"},
    "Hals und Extras": {cape:"Cape",antenna:"Antenne",headband:"Stirnband",scarf:"Schal",bandana:"Halstuch",bowTie:"Fliege",
      headphones:"Kopfhörer",flower:"Blume",bow:"Schleife",earmuffs:"Ohrwärmer"}
  };
  const styles = ["hat", "monocle", "cape", "glasses", "mohawk", "hair", "crown", "antenna", "headband", "none"];
  for(const group of Object.values(styleGroups))for(const key of Object.keys(group))if(!styles.includes(key))styles.push(key);
  const animals = {fox:"Fuchs", rabbit:"Hase", cat:"Katze", bear:"Bär", owl:"Eule", panda:"Panda",
    mouse:"Maus", penguin:"Pinguin", koala:"Koala", dog:"Hund", deer:"Reh", elephant:"Elefant",
    zebra:"Zebra", tiger:"Tiger", raccoon:"Waschbär", frog:"Frosch", crocodile:"Krokodil"};
  const forms = ["classic", "slim", "broad", "round", "tall", "compact", "oval",...Object.keys(animals)];
  const colorNames={"#31749b":"Blau","#ac406c":"Pink","#397d51":"Grün","#bd6030":"Orange","#7063a8":"Violett",
    "#246f71":"Türkis","#925333":"Braun","#566478":"Schiefer","#966328":"Ocker","#4b7590":"Stahlblau",
    "#be4149":"Korallrot","#d9ba49":"Sonnengelb","#74b998":"Mint","#a88ac8":"Lavendel","#39405e":"Nachtblau"};
  const colors=Object.keys(colorNames);
  const formGroups={"Tiere":animals,"Menschen":{classic:"Standard",slim:"Schmal",broad:"Breit",round:"Rund",tall:"Länglich",compact:"Kompakt",oval:"Oval"}};
  const choices = {form: forms, color: colors, style: styles};
  function normalize(value) {
    const profile = value || {};
    return {
      name: typeof profile.name === "string" ? Array.from(profile.name.replace(/[\p{Cc}\p{Cf}]/gu, "").trim()).slice(0, 24).join("") : "",
      form: forms.includes(profile.form) ? profile.form : "",
      color: colors.includes(profile.color) ? profile.color : "",
      style: styles.includes(profile.style) ? profile.style : ""
    };
  }
  function available(profiles) {
    return Object.fromEntries(Object.entries(choices).map(([key, values]) => [key,
      values.filter(value => !profiles.some(profile => profile[key] === value))]));
  }
  function randomAnimal(exclude,random=Math.random){
    const pool=Object.keys(animals).filter(form=>form!==exclude);
    const form=pool[Math.floor(random()*pool.length)];
    const adjective=["Neugierig","Flink","Ruhig","Wach","Pfiffig","Mutig"][Math.floor(random()*6)];
    return {name:`${animals[form]} · ${adjective}`,form,color:colors[Math.floor(random()*colors.length)],
      style:styles[Math.floor(random()*styles.length)]};
  }
  const api = {normalize, available, choices, animals, randomAnimal, styleGroups, colorNames, formGroups};
  if (typeof module === "object") module.exports = api;
  else window.FKCVR.AvatarProfile = api;
})();