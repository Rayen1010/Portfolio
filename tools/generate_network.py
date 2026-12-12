"""Generate the synthetic district drawing used on the site.

Everything here is invented data: a jittered street grid, random buildings and
random demands. The method is real, in simplified form: building demands are
clustered with DBSCAN, each cluster is attached to the street network, pipes
are routed along streets from the source with NetworkX, and every pipe gets the
smallest standard diameter that keeps velocity under 1 m/s.

Usage (writes the SVG fragment to stdout):
    uv run --no-project --with networkx==3.5 --with shapely==2.1.1 \
        --with scikit-learn==1.7.1 python tools/generate_network.py > network.svg
"""

import math
import random
import sys

import networkx as nx
import numpy as np
from shapely.geometry import LineString, MultiPoint, Point, Polygon
from shapely.ops import polygonize, unary_union
from sklearn.cluster import DBSCAN

SEED = 11
WIDTH, HEIGHT = 1120, 860
COLS, ROWS = 9, 7
DIAMETERS_MM = [63, 90, 110, 160, 200, 250, 315, 400]
MAX_VELOCITY = 1.0  # m/s


def street_graph(rng):
    """A jittered grid with some streets removed and one diagonal avenue."""
    graph = nx.Graph()
    step_x, step_y = WIDTH / (COLS - 1.0), HEIGHT / (ROWS - 1.0)
    for i in range(COLS):
        for j in range(ROWS):
            shear = 26 * math.sin(j * 0.9) + 14 * math.cos(i * 0.8)
            x = i * step_x + shear + rng.uniform(-13, 13)
            y = j * step_y + 24 * math.sin(i * 0.75) + rng.uniform(-11, 11)
            graph.add_node((i, j), pos=(x, y))
    for i in range(COLS):
        for j in range(ROWS):
            if i + 1 < COLS:
                graph.add_edge((i, j), (i + 1, j))
            if j + 1 < ROWS:
                graph.add_edge((i, j), (i, j + 1))
    for k in range(1, 6):
        graph.add_edge((k + 1, k - 1), (k + 2, k))
    inner = [e for e in graph.edges if all(0 < n[0] < COLS - 1 and 0 < n[1] < ROWS - 1 for n in e)]
    rng.shuffle(inner)
    for edge in inner[:13]:
        graph.remove_edge(*edge)
        if not nx.is_connected(graph) or min(graph.degree(edge[0]), graph.degree(edge[1])) < 2:
            graph.add_edge(*edge)
    for a, b in graph.edges:
        graph.edges[a, b]["length"] = math.dist(graph.nodes[a]["pos"], graph.nodes[b]["pos"])
    return graph


def blocks(graph):
    lines = [LineString([graph.nodes[a]["pos"], graph.nodes[b]["pos"]]) for a, b in graph.edges]
    faces = []
    for face in polygonize(unary_union(lines)):
        inset = face.buffer(-9, join_style=2)
        if inset.geom_type == "Polygon" and inset.area > 1500:
            faces.append(inset)
    return faces


def buildings(face, rng):
    """Small rectangles along the long side of a block."""
    box = face.minimum_rotated_rectangle
    xs = list(box.exterior.coords)
    edge = max(zip(xs, xs[1:]), key=lambda e: math.dist(*e))
    angle = math.atan2(edge[1][1] - edge[0][1], edge[1][0] - edge[0][0])
    cos, sin = math.cos(angle), math.sin(angle)
    cx, cy = face.centroid.coords[0]
    inner = face.buffer(-5)
    found = []
    for u in range(-6, 7):
        for v in range(-5, 6):
            if rng.random() < 0.2:
                continue
            px, py = u * 25, v * 27
            w, h = rng.uniform(6, 9.5), rng.uniform(6.5, 10)
            corners = [(px - w, py - h), (px + w, py - h), (px + w, py + h), (px - w, py + h)]
            shape = Polygon([(cx + x * cos - y * sin, cy + x * sin + y * cos) for x, y in corners])
            if inner.contains(shape):
                found.append(shape)
    return found


def path(points, close=False):
    body = "L".join(f"{x:.0f} {y:.0f}" for x, y in points)
    return f"M{body}" + ("Z" if close else "")


def main() -> int:
    rng = random.Random(SEED)
    graph = street_graph(rng)
    faces = blocks(graph)
    kinds = {"home": [], "public": [], "green": []}
    homes = []
    for face in faces:
        kind = rng.choices(["home", "public", "green"], [0.66, 0.19, 0.15])[0]
        kinds[kind].append(face)
        if kind != "green":
            homes += [(b, 0.16 if kind == "home" else 0.34) for b in buildings(face, rng)]

    # Demand: one value per building, clustered with DBSCAN.
    points = np.array([b.centroid.coords[0] for b, _ in homes])
    labels = DBSCAN(eps=31, min_samples=4).fit_predict(points)
    demand, hulls = {}, []
    for label in sorted(set(labels) - {-1}):
        members = [i for i, value in enumerate(labels) if value == label]
        flow = sum(homes[i][1] for i in members)  # L/s
        hull = MultiPoint(points[members]).convex_hull.buffer(13)
        centre = hull.centroid
        node = min(graph.nodes, key=lambda n: centre.distance(Point(graph.nodes[n]["pos"])))
        demand[node] = demand.get(node, 0) + flow
        hulls.append((hull, centre, node))

    # Routing: shortest street path from the source to every demand node.
    source = (0, 5)
    tree = nx.single_source_dijkstra_path(graph, source, weight="length")
    flows = {}
    for node, flow in demand.items():
        for a, b in zip(tree[node], tree[node][1:]):
            flows[(a, b)] = flows.get((a, b), 0) + flow

    def diameter(flow):
        needed = math.sqrt(4 * flow / 1000 / (math.pi * MAX_VELOCITY)) * 1000
        return next((d for d in DIAMETERS_MM if d >= needed), DIAMETERS_MM[-1])

    by_size = {}
    for (a, b), flow in flows.items():
        by_size.setdefault(diameter(flow), []).append((graph.nodes[a]["pos"], graph.nodes[b]["pos"]))

    out = []
    for kind, items in kinds.items():
        d = "".join(path(f.exterior.coords[:-1], True) for f in items)
        out.append(f'<path class="n-{kind}" d="{d}"/>')
    out.append('<path class="n-build" d="%s"/>' % "".join(path(b.exterior.coords[:-1], True) for b, _ in homes))
    streets = "".join(path([graph.nodes[a]["pos"], graph.nodes[b]["pos"]]) for a, b in graph.edges)
    out.append(f'<path class="n-street" d="{streets}"/>')
    rings = "".join(path(h.simplify(1.5).exterior.coords[:-1], True) for h, _, _ in hulls)
    links = "".join(path([c.coords[0], graph.nodes[n]["pos"]]) for _, c, n in hulls)
    dots = "".join(f'<circle cx="{c.x:.0f}" cy="{c.y:.0f}" r="5"/>' for _, c, _ in hulls)
    out.append(f'<g class="n-demand"><path class="n-ring" d="{rings}"/><path class="n-link" d="{links}"/>{dots}</g>')
    pipes = []
    for size in sorted(by_size, reverse=True):
        d = "".join(path(p) for p in by_size[size])
        pipes.append(f'<path style="stroke-width:{2.4 + size / 24:.1f}" d="{d}"/>')
    taps = "".join(
        '<circle cx="%.0f" cy="%.0f" r="5.5"/>' % graph.nodes[n]["pos"] for n in demand if n != source
    )
    sx, sy = graph.nodes[source]["pos"]
    out.append(f'<g class="n-pipes">{"".join(pipes)}<g class="n-taps">{taps}</g></g>')
    out.append(f'<g class="n-source"><circle cx="{sx:.0f}" cy="{sy:.0f}" r="17"/></g>')
    print("\n".join(out))
    total = sum(math.dist(*p) for ps in by_size.values() for p in ps)
    print(
        f"buildings={len(homes)} clusters={len(hulls)} pipes={len(flows)} "
        f"length={total:.0f} flow={sum(demand.values()):.0f}L/s sizes={ {k: len(v) for k, v in by_size.items()} } source={sx:.0f},{sy:.0f}",
        file=sys.stderr,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
