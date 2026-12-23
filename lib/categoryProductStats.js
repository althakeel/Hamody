export function collectProductCategoryIds(product = {}) {
  const ids = new Set();

  if (product?.category) {
    ids.add(String(product.category));
  }

  if (Array.isArray(product?.categories)) {
    product.categories.forEach((categoryId) => {
      if (categoryId) ids.add(String(categoryId));
    });
  }

  return ids;
}

/** Products tagged directly on each category ID (no children). */
export function buildCategoryProductCounts(products = []) {
  const counts = {};

  products.forEach((product) => {
    collectProductCategoryIds(product).forEach((categoryId) => {
      counts[categoryId] = (counts[categoryId] || 0) + 1;
    });
  });

  return counts;
}

export function collectCategoryBranchIds(categories = [], rootId = '') {
  const childrenByParent = new Map();
  for (const category of categories) {
    const id = String(category?._id || '').trim();
    const parentId = String(category?.parentId || '').trim();
    if (!id || !parentId) continue;
    if (!childrenByParent.has(parentId)) childrenByParent.set(parentId, []);
    childrenByParent.get(parentId).push(id);
  }
  return collectDescendantIds(childrenByParent, rootId);
}

function collectDescendantIds(childrenByParent, rootId) {
  const root = String(rootId || '').trim();
  if (!root) return [];

  const ids = [root];
  const queue = [root];
  while (queue.length) {
    const current = queue.shift();
    const children = childrenByParent.get(current) || [];
    for (const childId of children) {
      if (ids.includes(childId)) continue;
      ids.push(childId);
      queue.push(childId);
    }
  }
  return ids;
}

/**
 * Counts like the storefront: products tagged on this category OR any subcategory.
 * Matches /category/... and /shop category expansion.
 */
export function buildInclusiveCategoryProductCounts(products = [], categories = []) {
  const childrenByParent = new Map();
  const allIds = [];

  for (const category of categories) {
    const id = String(category?._id || '').trim();
    if (!id) continue;
    allIds.push(id);
    const parentId = String(category?.parentId || '').trim();
    if (!parentId) continue;
    if (!childrenByParent.has(parentId)) childrenByParent.set(parentId, []);
    childrenByParent.get(parentId).push(id);
  }

  const descendantSets = new Map();
  for (const id of allIds) {
    descendantSets.set(id, new Set(collectDescendantIds(childrenByParent, id)));
  }

  const counts = {};
  for (const id of allIds) counts[id] = 0;

  for (const product of products) {
    const productCats = collectProductCategoryIds(product);
    if (!productCats.size) continue;

    for (const [categoryId, descSet] of descendantSets.entries()) {
      let hit = false;
      for (const productCatId of productCats) {
        if (descSet.has(productCatId)) {
          hit = true;
          break;
        }
      }
      if (hit) counts[categoryId] += 1;
    }
  }

  return counts;
}

/**
 * Distinct published SKUs on a category or any subcategory.
 * Matches the category page "N products available" count.
 */
export function buildInclusiveDistinctSkuCounts(products = [], categories = []) {
  const parentById = new Map();
  const allIds = [];

  for (const category of categories) {
    const id = String(category?._id || '').trim();
    if (!id) continue;
    allIds.push(id);
    parentById.set(id, String(category?.parentId || '').trim());
  }

  const skuSets = new Map(allIds.map((id) => [id, new Set()]));

  for (const product of products) {
    const skuKey = String(product?.__skuDedupeKey || '').trim();
    if (!skuKey) continue;
    for (const startId of collectProductCategoryIds(product)) {
      let current = startId;
      const seen = new Set();
      while (current && skuSets.has(current) && !seen.has(current)) {
        seen.add(current);
        skuSets.get(current).add(skuKey);
        current = parentById.get(current) || '';
      }
    }
  }

  const counts = {};
  for (const id of allIds) counts[id] = skuSets.get(id)?.size || 0;
  return counts;
}

export function categoryProductCount(counts, categoryId) {
  return Number(counts?.[String(categoryId || '')] || 0);
}

/** Drop parent, child, and subcategory rows that have no published products. */
export function omitUnstockedCategories(categories = [], counts = {}) {
  const list = Array.isArray(categories) ? categories : [];
  const stocked = list.filter((category) => categoryProductCount(counts, category?._id) > 0);
  const stockedIds = new Set(stocked.map((category) => String(category?._id || '')));

  return stocked.map((category) => {
    if (!Array.isArray(category?.children) || category.children.length === 0) return category;
    return {
      ...category,
      children: category.children.filter((child) => (
        stockedIds.has(String(child?._id || '')) || categoryProductCount(counts, child?._id) > 0
      )),
    };
  });
}

/** Missing productCount stays visible so older payloads and the seller dashboard do not go blank. */
export function isStockedCategory(category) {
  if (category?.productCount == null) return true;
  return Number(category.productCount) > 0;
}

/**
 * Childless categories can still open a navbar menu from related top-level
 * categories that share most of their products with that parent.
 */
export function selectRelatedMenuChildren(categories = [], assignments = [], options = {}) {
  const minShared = Number(options.minShared) > 0 ? Number(options.minShared) : 8;
  const minShare = Number(options.minShare) > 0 ? Number(options.minShare) : 0.5;
  const departmentShare = Number(options.departmentShare) > 0 ? Number(options.departmentShare) : 0.8;
  const limit = Number(options.limit) > 0 ? Number(options.limit) : 12;

  const list = Array.isArray(categories) ? categories : [];
  const byId = new Map();
  const childrenByParent = new Map();

  for (const category of list) {
    const id = String(category?._id || category?.id || '').trim();
    if (!id) continue;
    byId.set(id, category);
    const parentId = String(category?.parentId || '').trim();
    if (!parentId || parentId === id) continue;
    const kids = childrenByParent.get(parentId) || [];
    kids.push(id);
    childrenByParent.set(parentId, kids);
  }

  const ownCounts = new Map();
  const groups = [];
  for (const assignment of Array.isArray(assignments) ? assignments : []) {
    const ids = [...new Set(
      (Array.isArray(assignment) ? assignment : [])
        .map((id) => String(id || '').trim())
        .filter((id) => byId.has(id)),
    )];
    if (!ids.length) continue;
    groups.push(ids);
    ids.forEach((id) => ownCounts.set(id, (ownCounts.get(id) || 0) + 1));
  }

  const related = new Map();
  for (const parentId of byId.keys()) {
    if ((childrenByParent.get(parentId) || []).length) continue;

    const shared = new Map();
    for (const ids of groups) {
      if (!ids.includes(parentId)) continue;
      ids.forEach((id) => {
        if (id === parentId) return;
        shared.set(id, (shared.get(id) || 0) + 1);
      });
    }

    const children = [...shared.entries()]
      .map(([id, count]) => {
        const child = byId.get(id);
        if (!child) return null;
        if (String(child.parentId || '').trim()) return null;
        const total = ownCounts.get(id) || 0;
        const share = total ? count / total : 0;
        const hasChildren = (childrenByParent.get(id) || []).length > 0;
        const requiredShare = hasChildren ? departmentShare : minShare;
        if (count < minShared || share < requiredShare) return null;
        return { id, count, name: String(child.name || '') };
      })
      .filter(Boolean)
      .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name))
      .slice(0, limit)
      .map((item) => item.id);

    if (children.length) related.set(parentId, children);
  }

  return related;
}

export function attachRelatedMenuChildren(categories = [], relatedMap = new Map()) {
  const list = Array.isArray(categories) ? categories : [];
  const byId = new Map(list.map((category) => [String(category?._id || category?.id || ''), category]));

  return list.map((category) => {
    const id = String(category?._id || category?.id || '').trim();
    if (Array.isArray(category?.children) && category.children.length) return category;
    const relatedIds = relatedMap instanceof Map ? relatedMap.get(id) || [] : [];
    if (!relatedIds.length) return category;

    const children = relatedIds
      .map((relatedId) => byId.get(relatedId))
      .filter(Boolean)
      .map((child) => ({
        ...child,
        children: Array.isArray(child.children) ? child.children : [],
      }));

    return children.length ? { ...category, children } : category;
  });
}
