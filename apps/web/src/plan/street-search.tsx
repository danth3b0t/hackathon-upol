import { fitMap } from "@uzavirky/map";
import { SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "#components/ui/combobox";
import { Field, FieldDescription, FieldLabel } from "#components/ui/field";
import { InputGroupAddon } from "#components/ui/input-group";
import { useToggleSection } from "#components/map-area";
import { setPreview, useMapData } from "../map/map-data";

interface Hit {
  section: string;
  name: string;
  extent: string | null;
}

/** "Najít ulici": arrow keys preview the section on the map, Enter adds it to the selection (keyboard path). */
export function StreetSearch() {
  const { index } = useMapData();
  const toggle = useToggleSection();
  const [query, setQuery] = useState("");
  const hits = useMemo<Hit[]>(
    () => (index && query ? index.search(query, 12) : []),
    [index, query],
  );
  const frame = (section: string) => {
    const pts =
      index?.section(section).flatMap((r) => r.geometry.coordinates as [number, number][]) ?? [];
    if (pts.length) fitMap(pts, 16);
  };
  return (
    <Field>
      <FieldLabel htmlFor="street-search">Najít ulici</FieldLabel>
      <Combobox<Hit>
        items={hits}
        filter={null}
        inputValue={query}
        onInputValueChange={(v) => setQuery(v)}
        itemToStringLabel={(h) => h.name}
        value={null}
        onValueChange={(h) => {
          if (!h) return;
          setPreview(null);
          toggle(h.section);
          frame(h.section);
          setQuery("");
        }}
        onItemHighlighted={(h, d) => {
          setPreview(h?.section ?? null);
          if (h && d.reason === "keyboard") frame(h.section);
        }}
        onOpenChange={(open) => !open && setPreview(null)}
      >
        <ComboboxInput
          id="street-search"
          type="search"
          data-testid="street-search"
          placeholder="Např. Tylova"
          showTrigger={false}
          disabled={!index}
          aria-describedby="street-search-hint"
        >
          <InputGroupAddon align="inline-start">
            <SearchIcon aria-hidden className="size-[18px] text-text-2" />
          </InputGroupAddon>
        </ComboboxInput>
        <ComboboxContent>
          <ComboboxEmpty>Žádná ulice neodpovídá.</ComboboxEmpty>
          <ComboboxList>
            {(h: Hit) => (
              <ComboboxItem
                key={h.section}
                value={h}
                className="min-h-11 flex-col items-start gap-0 py-1.5"
              >
                <span className="font-bold">{h.name}</span>
                {h.extent && <span className="text-xs text-text-2">{h.extent}</span>}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <FieldDescription id="street-search-hint">
        Šipkami projdete výsledky, Enter vybere úsek.
      </FieldDescription>
    </Field>
  );
}
