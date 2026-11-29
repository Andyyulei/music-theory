import json
from pathlib import Path

LETTERS = "CDEFGAB"
SEMITONES = [0, 2, 4, 5, 7, 9, 11]
NUM = "零一二三四五六七八九十"
def pos(step):
    if 0 <= step <= 8:
        return "第" + NUM[step//2+1] + ("线" if step%2==0 else "间")
    n = -step if step<0 else step-8
    return ("下加" if step<0 else "上加") + NUM[(n+1)//2] + ("线" if n%2==0 else "间")

def generate():
    result = {"middle_c":"C4","middle_c_midi":60,"position_convention":"线间自下而上；紧邻谱外的间为上加一间或下加一间","clefs":{}}
    for clef, base, low, high in [("treble",4*7+2,4*7-2,6*7+2),("bass",2*7+4,2*7+2,4*7+2)]:
        rows=[]
        for i in range(low,high+1):
            octave, letter = divmod(i,7)
            rows.append({"note":LETTERS[letter]+str(octave),"midi":12*(octave+1)+SEMITONES[letter],"position":pos(i-base)})
        result["clefs"][clef]=rows
    return result

def validate(data):
    for clef, anchors in {"treble":{"C4":"下加一线","E4":"第一线","G4":"第二线","C5":"第三间","F5":"第五线","A5":"上加一线","C6":"上加二线","D6":"上加三间","E6":"上加三线"},"bass":{"G2":"第一线","B2":"第二线","D3":"第三线","F3":"第四线","A3":"第五线","C4":"上加一线"}}.items():
        rows=data["clefs"][clef]
        lookup={r["note"]:r["position"] for r in rows}
        assert len(lookup)==len(rows)==len({r["position"] for r in rows})
        assert all(lookup[k]==v for k,v in anchors.items())
        assert next(r["midi"] for r in rows if r["note"]=="C4")==60
    return data

if __name__=="__main__":
    data=validate(generate())
    path=Path(__file__).resolve().parents[1]/"data"/"staff-notes.json"
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
