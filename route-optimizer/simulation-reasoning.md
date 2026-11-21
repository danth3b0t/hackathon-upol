Ano, přesně tak! **Jednou z hlavních částí kalibrace bude upravování pravděpodobnostního rozdělení, podle kterého generujeme cesty automobilů.**

Ale pozor, můžeme upravovat dvě různé věci:

1. **Kolik aut cestuje** z jednotlivých oblastí.
2. **Kam tato auta cestují** – tedy pravděpodobnostní rozdělení jejich cílových destinací.

Ukážeme si to na příkladu.

## **1. Začneme pravděpodobnostmi z Vodafone dat**

Představme si, že pro auta začínající v Neředíně odhadneme následující rozdělení:

| Cíl       | Pravděpodobnost |
| --------- | --------------- |
| Centrum   | 50 %            |
| Envelopa  | 30 %            |
| Nové Sady | 20 %            |

Vygenerujeme 1 000 automobilů a simulátor je rozdělí přibližně takto:

- 500 aut → Centrum
- 300 aut → Envelopa
- 200 aut → Nové Sady

Na základě těchto cest vypočítáme trasy a spustíme simulaci.

## **2. Porovnáme simulaci s reálnými senzory**

Představme si, že máme tři senzory na různých silnicích.

| Senzor | Reálné měření | Simulace  |
| ------ | ------------- | --------- |
| A      | 600 aut/h     | 400 aut/h |
| B      | 300 aut/h     | 450 aut/h |
| C      | 500 aut/h     | 550 aut/h |

Všechny hodnoty jsou hypotetické.

Vidíme, že naše simulace neodpovídá realitě.

**Co teď uděláme?**

Optimalizační algoritmus může například zjistit, že musíme zvýšit počet cest směrem do centra a snížit počet cest směrem na Envelopu.

Upraví proto naše rozdělení:

| Cíl       | Původně | Po kalibraci |
| --------- | ------- | ------------ |
| Centrum   | 50 %    | 60 %         |
| Envelopa  | 30 %    | 20 %         |
| Nové Sady | 20 %    | 20 %         |

Potom znovu vygenerujeme cesty, spustíme simulaci a porovnáme výsledky se senzory.

Tento proces opakujeme, dokud nedosáhneme dostatečně malé chyby.

Důležité: Tato konkrétní úprava je pouze ilustrace. Bez znalosti umístění senzorů a tras nemůžeme určit, které pravděpodobnosti se mají zvýšit.

## **3. Jak to bude fungovat matematicky?**

Můžeme si definovat:

\\[ P(j\mid i,t) \\]

Což znamená pravděpodobnost, že automobil vyjíždějící z oblasti \\(i\\) v čase \\(t\\) míří do oblasti \\(j\\).

Ale potřebujeme také:

\\[ N_i(t) \\]

Tedy počet aut vyjíždějících z oblasti \\(i\\) v čase \\(t\\).

Potom je naše OD matice:

\\[ \boxed{D\_{ij}(t)=N_i(t)\cdot P(j\mid i,t)} \\]

A kalibrace bude optimalizovat parametry \\(N_i(t)\\) a \\(P(j\mid i,t)\\) tak, aby simulované intenzity odpovídaly skutečným měřením.

Například minimalizujeme:

\\[ \mathcal L = \sum\_{s,t} \left( F\_{s,t}^{sim}-F\_{s,t}^{real} \right)^2 \\]

Kde \\(F\_{s,t}\\) je počet automobilů projíždějících senzorem \\(s\\) v čase \\(t\\).

Současně bychom měli omezit změny oproti původním Vodafone odhadům, aby algoritmus nevytvořil nerealistické rozdělení jen kvůli několika senzorům.

## **4. Ale nemusí být chyba pouze v pravděpodobnostech**

Tohle je důležité.

Představme si, že máme správný počet automobilů i jejich cíle, ale v simulaci projíždí senzorem A méně aut než ve skutečnosti.

Důvodem může být také to, že:

- Simulátor vybírá nesprávné trasy.
- Máme špatně odhadnutou kapacitu některých silnic.
- Chybně modelujeme semafory.
- Automobily kvůli kolonám projíždějí senzorem později.

Proto bych **nekalibroval pouze pravděpodobnostní rozdělení**, ale případně také parametry samotného dopravního modelu.

### **Celý proces**

**Výchozí&#x20;**\\(N_i(t)\\)**&#x20;a&#x20;**\\(P(j\mid i,t)\\)

**Traffic Simulation**

**Porovnání se skutečnými senzory**

**Úprava OD matice / parametrů modelu**

Opakujeme, dokud model neodpovídá měřením

**Shrnutí:** Ano, můžeme kalibrovat pravděpodobnostní rozdělení získané z Vodafone dat. V praxi je ale ještě přesnější říkat, že **kalibrujeme celou OD matici** – tedy počet aut mezi každou dvojicí oblastí – a případně parametry dopravní simulace.

Až potom máme dostatečně věrohodnou baseline, na které můžeme zkoušet jednotlivé uzavírky.

If you want, I can:

- Zeptej se na způsob kalibrace simulace pomocí dat z měření silnic
- Požádej o konkrétní příklad optimalizace OD matice při kalibraci
- Zaujmi o vysvětlení významu rychlostních dat z dopravních senzorů
