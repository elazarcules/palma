"""Trusted local operator bridge; explicit synthetic file, not a job queue."""
import base64
from pdf_preview import render_verified_page
from pipeline import rpc
from compare import Rejected
import re

def publish_page(version, source, page, call=rpc, render=render_verified_page):
    if not isinstance(version,str) or not re.fullmatch(r"[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}",version):
        raise Rejected("Invalid version")
    if type(page) is not int or not 1 <= page <= 20:
        raise Rejected("Invalid page")
    resolved=call("palma_sign_preview_source",{"p_version":version})
    if not isinstance(resolved,dict) or resolved.get("version")!=version or not isinstance(resolved.get("integrity"),dict):
        raise Rejected("Source unavailable")
    metadata,raw=render(source,resolved["integrity"],page)
    result=call("palma_sign_preview_publish",{"p_version":version,"p_page":page,"p_metadata":metadata,"p_png_base64":base64.b64encode(raw).decode("ascii")})
    if type(result) is not bool:
        raise Rejected("Publication unconfirmed")
    return result
