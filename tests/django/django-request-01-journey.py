"""Proves the order of the stops: middleware, URL patterns, view, template, middleware."""
from django.template import Context, Engine

stops = [s["name"] for s in lesson["visual"]["stops"]]
assert stops == ["Browser", "Middleware", "URL patterns", "View", "Model", "Template", "Middleware again", "Browser again"]

code = '''
from django.template import Context, Engine
from django.urls import register_converter
class Spy:
    regex = "[0-9]+"
    def to_python(self, value): print("urls"); return int(value)
    def to_url(self, value): return str(value)
from django.urls.converters import REGISTERED_CONVERTERS
if "spy" not in REGISTERED_CONVERTERS: register_converter(Spy, "spy")
def mw(get_response):
    def middleware(request):
        print("middleware in"); response = get_response(request); print("middleware out")
        return response
    return middleware
def shout(): print("template"); return "page"
def book(request, id):
    print("view", id)
    return HttpResponse(Engine().from_string("{{ x }}").render(Context({"x": shout})))
MIDDLEWARE = ["mysite.mw"]
urlpatterns = [path("books/<spy:id>/", book)]
'''
assert visit(code, "/books/5/") == "middleware in\nurls\nview 5\ntemplate\nmiddleware out\n200 page", visit(code, "/books/5/")
