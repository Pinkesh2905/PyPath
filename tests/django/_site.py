"""Runs a one-file Django site from a lesson, with real Django. Used only by the tests, never on the phone."""
import contextlib, io, logging, sys, types
import django
from django.conf import settings

APPS = ["django.contrib.contenttypes", "django.contrib.auth", "django.contrib.sessions"]
settings.configure(INSTALLED_APPS=APPS, DEBUG=False, ALLOWED_HOSTS=["*"], SECRET_KEY="tests-only", ROOT_URLCONF="mysite", LOGGING_CONFIG=None)
logging.disable(logging.CRITICAL)
django.setup()

from django.test import Client, override_settings
from django.urls import clear_url_caches

# The app tells the learner that these imports are hidden.
HIDDEN_IMPORTS = """
from django.http import Http404, HttpResponse, JsonResponse
from django.urls import path
"""


def visit(code, url, method="get"):
    """Loads the site, opens the address, and returns what it printed plus the answer, or None if it broke completely."""
    printed = io.StringIO()
    try:
        with contextlib.redirect_stdout(printed):
            site = types.ModuleType("mysite")
            sys.modules["mysite"] = site
            exec(HIDDEN_IMPORTS, site.__dict__)
            exec(compile(code, "mysite.py", "exec"), site.__dict__)
            clear_url_caches()
            with override_settings(MIDDLEWARE=getattr(site, "MIDDLEWARE", [])):
                response = getattr(Client(raise_request_exception=False), method)(url)
    except Exception:
        return None
    page = response.content.decode() if response.status_code == 200 else response.reason_phrase
    return f"{printed.getvalue()}{response.status_code} {page}"


def match(patterns, url):
    """Which of the lesson's patterns answers this address, and what does the view get?"""
    views = "\n".join(
        f"def {p['view']}(request, **got): return HttpResponse('{i}|' + ', '.join(f'{{k}}={{v!r}}' for k, v in got.items()))"
        for i, p in enumerate(patterns)
    )
    urls = ", ".join(f"path({p['route']!r}, {p['view']})" for p in patterns)
    answer = visit(f"{views}\nurlpatterns = [{urls}]", url)
    if answer == "404 Not Found":
        return None, None
    index, got = answer.removeprefix("200 ").split("|")
    return int(index), got or None
