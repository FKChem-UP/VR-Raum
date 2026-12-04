"use strict";

(function () {
  const styles = ["hat", "monocle", "cape", "glasses", "mohawk", "hair", "crown", "antenna", "headband", "none"];
  const animals = {fox:"Fuchs", rabbit:"Hase", cat:"Katze", bear:"Bär", owl:"Eule", panda:"Panda",
    mouse:"Maus", penguin:"Pinguin", koala:"Koala", dog:"Hund", deer:"Reh", elephant:"Elefant",
    zebra:"Zebra", tiger:"Tiger", raccoon:"Waschbär", frog:"Frosch", crocodile:"Krokodil"};
  const forms = ["classic", "slim", "broad", "round", "tall", "compact", "oval",...Object.keys(animals)];
  const colors = ["#31749b", "#ac406c", "#397d51", "#bd6030", "#7063a8", "#246f71", "#925333", "#566478", "#966328", "#4b7590"];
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
  const api = {normalize, available, choices, animals, randomAnimal};
  if (typeof module === "object") module.exports = api;
  else window.FKCVR.AvatarProfile = api;
})();