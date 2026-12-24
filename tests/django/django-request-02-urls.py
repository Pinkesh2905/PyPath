"""Proves the claims in the text: the method does not matter, and exact-first fixes the order surprise."""
code = 'def a(request): return HttpResponse(request.method)\nurlpatterns = [path("books/", a)]'
assert visit(code, "/books/") == "200 GET"
assert visit(code, "/books/", "post") == "200 POST"

lines = lesson["example"]["code"].split("\n")
assert "by_name" in lines[7] and "new_book" in lines[8]
lines[7], lines[8] = lines[8], lines[7]
assert visit("\n".join(lines), "/books/new/") == "200 New book form"

fixed = lesson["exercises"][1]["code"].replace("<id>", "<int:id>")
assert visit(fixed, "/page/hello/") == "404 Not Found"
