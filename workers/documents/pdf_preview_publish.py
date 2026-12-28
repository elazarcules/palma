"""Trusted local operator bridge; explicit synthetic file, not a job queue."""
import base64
import hashlib
from pdf_preview import render_verified_page
from pipeline import rpc
from compare import Rejected, canonical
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
    if not isinstance(metadata,dict) or not isinstance(raw,bytes):
        raise Rejected("Invalid preview result")
    body=dict(metadata)
    digest=body.pop("previewSha256",None)
    raster=body.get("raster")
    if (digest!=hashlib.sha256(canonical(body)).hexdigest()
            or body.get("sourceIntegrity")!=resolved["integrity"]
            or body.get("renderedPage")!=page or body.get("signable") is not False
            or not isinstance(raster,dict) or raster.get("bytes")!=len(raw)
            or raster.get("sha256")!=hashlib.sha256(raw).hexdigest()):
        raise Rejected("Preview integrity mismatch")
    result=call("palma_sign_preview_publish",{"p_version":version,"p_page":page,"p_metadata":metadata,"p_png_base64":base64.b64encode(raw).decode("ascii")})
    if type(result) is not bool:
        raise Rejected("Publication unconfirmed")
    return result
