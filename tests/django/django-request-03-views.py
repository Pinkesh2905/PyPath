"""Runs every card of the sorting game in real Django."""
def view(body): return f'def v(request):\n    {body}\nurlpatterns = [path("x/", v)]'
sites = [
    (view('return HttpResponse("Hi")'), "/x/"),
    (view('return HttpResponse("Hi")'), "/nothing-here/"),
    (view('HttpResponse("Hi")'), "/x/"),
    (view("raise Http404"), "/x/"),
    (view("10 / 0"), "/x/"),
    (view('return JsonResponse({"ok": True})'), "/x/"),
]
status = {"ok": "200", "missing": "404", "broken": "500"}
items = lesson["visual"]["items"]
assert len(items) == len(sites)
for item, (code, url) in zip(items, sites):
    assert visit(code, url)[:3] == status[item["bin"]], item["text"]

assert visit(lesson["example"]["code"], "/books/1/") == "200 Dune"
