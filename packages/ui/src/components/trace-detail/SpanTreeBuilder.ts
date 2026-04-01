import type { Span } from '../../api/types';

export interface TreeNode {
  span: Span;
  children: TreeNode[];
  depth: number;
  isExpanded: boolean;
}

export interface FlatRow {
  node: TreeNode;
  depth: number;
}

/**
 * Build a tree from a flat array of spans using parent_span_id linkage.
 * Two-pass algorithm: 1) map spanId -> node, 2) attach children to parents.
 */
export function buildSpanTree(spans: Span[]): TreeNode[] {
  const nodeMap = new Map<string, TreeNode>();

  // Pass 1: create nodes
  for (const span of spans) {
    nodeMap.set(span.span_id, {
      span,
      children: [],
      depth: 0,
      isExpanded: true,
    });
  }

  // Pass 2: attach children
  const roots: TreeNode[] = [];
  for (const span of spans) {
    const node = nodeMap.get(span.span_id)!;
    if (span.parent_span_id && nodeMap.has(span.parent_span_id)) {
      const parent = nodeMap.get(span.parent_span_id)!;
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  // Sort children by start_time
  function sortChildren(node: TreeNode) {
    node.children.sort(
      (a, b) => new Date(a.span.start_time).getTime() - new Date(b.span.start_time).getTime()
    );
    node.children.forEach(sortChildren);
  }
  roots.sort(
    (a, b) => new Date(a.span.start_time).getTime() - new Date(b.span.start_time).getTime()
  );
  roots.forEach(sortChildren);

  // Set depths
  function setDepth(node: TreeNode, depth: number) {
    node.depth = depth;
    node.children.forEach((c) => setDepth(c, depth + 1));
  }
  roots.forEach((r) => setDepth(r, 0));

  return roots;
}

/**
 * Flatten a tree into rows, respecting expand/collapse state.
 */
export function flattenTree(roots: TreeNode[]): FlatRow[] {
  const rows: FlatRow[] = [];

  function walk(node: TreeNode) {
    rows.push({ node, depth: node.depth });
    if (node.isExpanded) {
      node.children.forEach(walk);
    }
  }

  roots.forEach(walk);
  return rows;
}

/**
 * Toggle expand/collapse for a specific span in the tree.
 * Returns a new roots array (shallow clone path to the toggled node).
 */
export function toggleNode(roots: TreeNode[], spanId: string): TreeNode[] {
  function cloneAndToggle(node: TreeNode): TreeNode {
    if (node.span.span_id === spanId) {
      return { ...node, isExpanded: !node.isExpanded };
    }
    return {
      ...node,
      children: node.children.map(cloneAndToggle),
    };
  }
  return roots.map(cloneAndToggle);
}
