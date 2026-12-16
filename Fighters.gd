extends RefCounted
const STYLES = [
	{"name": "The Mountain", "color": Color("#243a45"), "power": 1.17, "speed": 0.87, "defense": 0.88, "special": 1.12, "description": "Heavy strikes • rooted defense"}, 
	{"name": "The Crane", "color": Color("#397d83"), "power": 0.94, "speed": 1.12, "defense": 1.0, "special": 1.0, "description": "Long aerial movement • agile kicks"}, 
	{"name": "The Tiger", "color": Color("#b65d3b"), "power": 1.1, "speed": 1.03, "defense": 1.06, "special": 1.06, "description": "Pressure fighter • powerful combinations"}, 
	{"name": "The Shadow", "color": Color("#6b527f"), "power": 0.91, "speed": 1.2, "defense": 1.02, "special": 0.92, "description": "Fast footwork • precise counters"}
]
static func stats(id): return STYLES[clampi(id, 0, 3)]
