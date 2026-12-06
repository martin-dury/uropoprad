/* =========================================================
   NASTAVENIA WEBU UROLOGICKEJ AMBULANCIE
   Jediné miesto, kde sa menia prístupy a rozvrh.
   Používajú ho: index.html, objednanie.html, rezervacie.html,
   dovolenka.html, pacienti.html.
   ========================================================= */
window.URO = {
  /* Supabase: Project Settings > API (Project URL a publishable key).
     Nikdy sem nedávajte service_role kľúč. */
  SUPABASE_URL: "https://kbbxawjvmuegakgtzjxe.supabase.co",
  SUPABASE_KEY: "sb_publishable_OWLrxtiTSWNmq9PNhYHPJQ_B20BGAJt",

  /* Kontaktný formulár a eRecept posiela Edge Function "contact".
     Kým nie je nasadená, nechajte false: formulár povie, že nič neodoslal. */
  CONTACT_ENABLED: false,

  /* Ordinačné hodiny (1 = pondelok ... 5 = piatok) */
  OPEN: { 1: ["07:00", "14:30"], 2: ["07:00", "14:30"], 3: ["07:00", "14:30"], 4: ["07:00", "14:30"], 5: ["07:00", "14:30"] },

  /* Denný program ambulancie (zobrazuje sa na úvodnej stránke) */
  DAY: [
    ["07:00", "Odbery krvi"],
    ["08:00", "Vyšetrenia a kontroly"],
    ["12:00", "Výsledky (MR, moč)"],
    ["13:00", "Obedňajšia prestávka"],
    ["13:30", "Administratíva"],
    ["14:30", "Koniec ordinačných hodín"]
  ],

  /* Typy návštev pre online objednanie.
     from/to = okno, step = dĺžka termínu v minútach.
     POZOR: rovnaké hodnoty musia byť v supabase/schema.sql (tabuľka visit_types). */
  VISITS: [
    { id: "preventivka", name: "Preventívna prehliadka", note: "Od 08:00 do 12:00", from: "08:00", to: "12:00", step: 15 },
    { id: "kontrola", name: "Kontrola", note: "Od 08:00 do 12:00", from: "08:00", to: "12:00", step: 15 },
    { id: "vysledky", name: "Výsledky", note: "MR, moč a iné vyšetrenia, od 12:00 do 13:00", from: "12:00", to: "13:00", step: 15 }
  ],
  BOOK_DAYS: [1, 2, 3, 4, 5],   // dni s online termínmi
  DAYS_AHEAD: 60,               // koľko dní dopredu
  MIN_LEAD_MINUTES: 60,         // dnešné časy bližšie ako 60 min sa nedajú vybrať

  CLINIC: {
    name: "Urologická ambulancia MUDr. Ján Vasiľ",
    short: "Urológia MUDr. Vasiľ",
    place: "Poliklinika Adus, 1. poschodie, Mnoheľova 2, 058 01 Poprad",
    phone: "0911 564 593",
    phoneTel: "+421911564593",
    email: "vasil@urologpoprad.sk"
  }
};
