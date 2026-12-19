import { describe, it, expect } from 'vitest';
import catalogData from '../data/asset-catalog.json';
import { AssetCatalog } from '../src/assets/AssetCatalog.js';

describe('AssetCatalog', () => {
  it('loads catalog JSON and filters by category, license, and search query', () => {
    const catalog = new AssetCatalog();
    catalog.loadFromJSON(catalogData);

    expect(catalog.size).toBe(catalogData.assets.length);
    expect(catalog.getByCategory('vegetation').length).toBeGreaterThanOrEqual(2);
    expect(catalog.getByLicense('CC0-1.0').length).toBeGreaterThanOrEqual(4);
    expect(catalog.search({ query: 'pine', category: 'vegetation' }).length).toBe(1);
    expect(catalog.validateLicense('tree_pine_stylized_01', ['CC0-1.0'])).toBe(true);
    expect(catalog.validateLicense('building_cottage_01', ['CC0-1.0'])).toBe(false);
  });

  it('rejects entries missing required metadata fields', () => {
    const catalog = new AssetCatalog();
    expect(() => catalog.register({ id: 'broken_asset' })).toThrow(/missing required field/i);
  });
});
