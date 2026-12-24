"""Proves the onion order, stopping early, and the facts about Django's own middleware."""
layer = '''
def layer(name, stop=False):
    def factory(get_response):
        def middleware(request):
            print(name, "in")
            if stop: return HttpResponse("stopped")
            response = get_response(request)
            print(name, "out")
            return response
        return middleware
    return factory
def home(request): print("view"); return HttpResponse("Hi")
urlpatterns = [path("", home)]
MIDDLEWARE = ["mysite.a", "mysite.b"]
'''
assert visit(layer + 'a, b = layer("A"), layer("B")', "/") == "A in\nB in\nview\nB out\nA out\n200 Hi"
assert visit(layer + 'a, b = layer("A"), layer("B", True)', "/") == "A in\nB in\nA out\n200 stopped"

# The visual uses Django's own layers, in the order of a new project.
import inspect, pathlib, django
from django.contrib.auth.middleware import AuthenticationMiddleware
from django.contrib.sessions.middleware import SessionMiddleware
from django.middleware.security import SecurityMiddleware
template = (pathlib.Path(django.__file__).parent / "conf/project_template/project_name/settings.py-tpl").read_text()
places = [template.index(name) for name in ("SecurityMiddleware", "SessionMiddleware", "AuthenticationMiddleware")]
assert places == sorted(places)
names = [s["name"] for s in lesson["visual"]["stops"]]
assert names == ["Security", "Sessions", "Authentication", "Your view", "Authentication", "Sessions", "Security"]
assert "SECURE_SSL_REDIRECT" in inspect.getsource(SecurityMiddleware)
assert "X-Content-Type-Options" in inspect.getsource(SecurityMiddleware.process_response)
assert "request.session =" in inspect.getsource(SessionMiddleware.process_request)
assert ".save()" in inspect.getsource(SessionMiddleware.process_response)
assert "request.user =" in inspect.getsource(AuthenticationMiddleware.process_request)
assert not hasattr(AuthenticationMiddleware, "process_response")
