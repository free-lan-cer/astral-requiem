"""Optional local dialogue draft. Review text before using it in stages.ts."""
from forge import engine,RAW
import json
brief = """별의 기억을 먹는 여섯 마녀가 도시를 결계로 바꿨다. 별을 되찾으러 떠난 성인 마법사 세렌이 전투 직전 각 마녀에게 한마디씩 한다.
1. 눈동자의 마녀가 사람의 기억을 지웠다.
2. 환영의 마녀가 거울 미궁으로 사람을 가뒀다.
3. 시간의 마녀가 시계탑의 초침을 멈췄다.
4. 꼭두각시의 마녀가 인형극을 조종한다.
5. 타락의 마녀가 별들을 하늘에서 떨어뜨린다.
6. 검은 별의 재앙의 마녀를 무너뜨리면 아침이 온다.
각자에게 건네는 세렌의 직접적인 대사를 여섯 줄, 한국어 반말로 각 20자 이내, 이름과 따옴표 없이 써라."""
schema={'type':'object','properties':{'lines':{'type':'array','minItems':6,'maxItems':6,'items':{'type':'string'}}},'required':['lines']}
if __name__=='__main__':
    state=engine.call('http://127.0.0.1:8765/api/resources')
    if state['running'] or state['queued']:
        raise SystemExit('Wait for other jobs')
    response=engine.gemma(brief,'Write concise original Korean game dialogue. Return JSON only.',schema,15263)
    (RAW/'lore.json').write_text(json.dumps(response,ensure_ascii=False,indent=2),encoding='utf8')
    print(response)
