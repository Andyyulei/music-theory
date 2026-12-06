"""Generate and validate the canonical natural-note positions used by the site."""

import json
from pathlib import Path

LETTERS = "CDEFGAB"
SEMITONES = (0, 2, 4, 5, 7, 9, 11)
NUM = "零一二三四五六七八九十"
RANGES = {
    # Diatonic index of first line, inclusive low and high notes.
    "treble": (4 * 7 + 2, 3 * 7 + 3, 6 * 7 + 2),  # E4, F3, E6
    "bass": (2 * 7 + 4, 1 * 7 + 5, 4 * 7 + 4),  # G2, A1, G4
}


def position(step):
    """Return the existing Chinese line/space label for a diatonic step."""
    if 0 <= step <= 8:
        return "第" + NUM[step // 2 + 1] + ("线" if step % 2 == 0 else "间")
    distance = -step if step < 0 else step - 8
    return ("下加" if step < 0 else "上加") + NUM[(distance + 1) // 2] + (
        "线" if distance % 2 == 0 else "间"
    )


def note_name(index):
    octave, letter = divmod(index, 7)
    return LETTERS[letter] + str(octave)


def midi_for(index):
    octave, letter = divmod(index, 7)
    return 12 * (octave + 1) + SEMITONES[letter]


def generate():
    result = {
        "middle_c": "C4",
        "middle_c_midi": 60,
        "position_convention": "线间自下而上；紧邻谱外的间为上加一间或下加一间",
        "clefs": {},
    }
    for clef, (first_line, low, high) in RANGES.items():
        rows = []
        for index in range(low, high + 1):
            step = index - first_line
            rows.append(
                {
                    "note": note_name(index),
                    "midi": midi_for(index),
                    "step": step,
                    "position": position(step),
                }
            )
        result["clefs"][clef] = rows
    return result


def validate(data):
    """Check the full ranges plus independent musical anchors and MIDI values."""
    assert data["middle_c"] == "C4"
    assert data["middle_c_midi"] == 60
    assert set(data["clefs"]) == {"treble", "bass"}
    expected = {
        "treble": {
            "bounds": ("F3", "E6"),
            "first_line": ("E4", 64),
            "fifth_line": ("F5", 77),
            "anchors": {
                "F3": (53, -6, "下加三线"),
                "C4": (60, -2, "下加一线"),
                "E4": (64, 0, "第一线"),
                "G4": (67, 2, "第二线"),
                "F5": (77, 8, "第五线"),
                "C6": (84, 12, "上加二线"),
                "E6": (88, 14, "上加三线"),
            },
            "first_line_index": 30,
        },
        "bass": {
            "bounds": ("A1", "G4"),
            "first_line": ("G2", 43),
            "fifth_line": ("A3", 57),
            "anchors": {
                "A1": (33, -6, "下加三线"),
                "G2": (43, 0, "第一线"),
                "B2": (47, 2, "第二线"),
                "A3": (57, 8, "第五线"),
                "C4": (60, 10, "上加一线"),
                "G4": (67, 14, "上加三线"),
            },
            "first_line_index": 18,
        },
    }

    for clef, checks in expected.items():
        rows = data["clefs"][clef]
        assert len(rows) == 21, f"{clef} must have 21 positions"
        assert (rows[0]["note"], rows[-1]["note"]) == checks["bounds"]
        assert rows[0]["step"] == -6 and rows[-1]["step"] == 14
        assert len({row["note"] for row in rows}) == 21
        assert len({row["step"] for row in rows}) == 21
        previous = None
        for row in rows:
            name = row["note"]
            letter = LETTERS.index(name[0])
            octave = int(name[1:])
            index = octave * 7 + letter
            step = index - checks["first_line_index"]
            assert row["step"] == step
            assert row["midi"] == 12 * (octave + 1) + SEMITONES[letter]
            assert row["position"] == position(step)
            assert previous is None or index == previous + 1
            previous = index
        lookup = {row["note"]: row for row in rows}
        assert lookup[checks["first_line"][0]]["midi"] == checks["first_line"][1]
        assert lookup[checks["fifth_line"][0]]["position"] == "第五线"
        for name, (midi, step, label) in checks["anchors"].items():
            row = lookup[name]
            assert (row["midi"], row["step"], row["position"]) == (midi, step, label)
    return data


if __name__ == "__main__":
    result = validate(generate())
    path = Path(__file__).resolve().parents[1] / "data" / "staff-notes.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
