/**
 * Map region. packages/map (MapStage) is not merged yet; until then this keeps the layout and test id so every
 * overlay can be built and tested. Swap the body for <MapStage> when @uzavirky/map lands.
 */
export function MapArea() {
  return (
    <main
      id="mapa"
      aria-label="Mapa dopravy"
      data-testid="map-region"
      className="absolute inset-0 bg-[var(--map-land)]"
    />
  );
}
