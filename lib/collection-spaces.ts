export const unfiledSpace = { id: "unfiled", name: "未分类" };
export const maxSpaceNameLength = 32;

export type CollectionSpace = { id: string; name: string };
export type SpaceLayout = { spaces: CollectionSpace[]; assignments: Record<string, string> };
export type ImportFile = { file: File; space: string; text: string };
export const emptySpaceLayout: SpaceLayout = { spaces: [], assignments: {} };

export type SpaceAction =
  | { kind: "create" }
  | { kind: "rename"; space: CollectionSpace }
  | { kind: "remove"; space: CollectionSpace }
  | { kind: "move"; entryId: string; from: string };

export function spaceHref(basePath: string, id: string) {
  return `${basePath}?space=${encodeURIComponent(id)}`;
}

export function placeInSpace(layout: SpaceLayout, entryId: string, spaceId: string): SpaceLayout {
  const assignments = { ...layout.assignments };
  if (spaceId === unfiledSpace.id) {
    delete assignments[entryId];
  } else {
    if (!layout.spaces.some((space) => space.id === spaceId)) throw new Error("这个空间已不存在，请重新选择。");
    assignments[entryId] = spaceId;
  }
  return { ...layout, assignments };
}

export const spaceKey = (name: string) => name.normalize("NFKC").trim().toLowerCase();

export function applySpaceAction(current: SpaceLayout, action: SpaceAction, value: string, newId: string): SpaceLayout {
  if (action.kind === "move") return placeInSpace(current, action.entryId, value);
  if (action.kind === "remove") return {
    spaces: current.spaces.filter((space) => space.id !== action.space.id),
    assignments: Object.fromEntries(Object.entries(current.assignments).filter(([, target]) => target !== action.space.id)),
  };
  const name = value.trim();
  if (!spaceKey(name) || name.length > maxSpaceNameLength) throw new Error("请输入有效的空间名称。");
  if ([...current.spaces, unfiledSpace].some((space) =>
    (action.kind !== "rename" || space.id !== action.space.id) && spaceKey(space.name) === spaceKey(name)
  )) throw new Error("已有同名空间，请换一个名称。");
  if (action.kind === "rename") return {
    ...current, spaces: current.spaces.map((space) => space.id === action.space.id ? { ...space, name } : space),
  };
  return { ...current, spaces: [...current.spaces, { id: newId, name }] };
}

export function importLayout(layout: SpaceLayout, rows: { id: string; space: string }[]) {
  // 在写入事务里重新匹配，避免同名空间重复创建或覆盖其他标签页的更新。
  for (const { id, space } of rows) {
    let target = [...layout.spaces, unfiledSpace].find((item) => spaceKey(item.name) === spaceKey(space));
    if (!target) {
      target = { id: crypto.randomUUID(), name: space.trim() };
      layout = applySpaceAction(layout, { kind: "create" }, target.name, target.id);
    }
    layout = placeInSpace(layout, id, target.id);
  }
  return layout;
}

export function writeSpaceLayout(store: IDBObjectStore, key: string, update: (layout: SpaceLayout) => SpaceLayout, onError?: (error: unknown) => void) {
  const request = store.get(key);
  request.onsuccess = () => {
    try {
      store.put(update(request.result ?? emptySpaceLayout), key);
    } catch (error) {
      onError?.(error);
      store.transaction.abort();
    }
  };
  return request;
}
