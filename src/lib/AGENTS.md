# News sources

- News page and market ticker share loadAgroNews (Google/Bing RSS), without Marketaux or AI translation; quote cache is independent of news to avoid key-gated rates and stale news timestamps.

# Receipt permissions

- Extend podeRegistrarRecebimento for literal buyer (all purchases) and comprador_setorial (requester/responsible only); use compradorResponsavel for assigned_to or verified profile name in UI and server. isOfficialBuyer must test the literal buyer role, not the inclusive isBuyer flag, to avoid widening sectoral authority. Keep the existing receipt table and automatic Pipefy call unchanged; require NF, boleto when applicable and saved payment data, never XML. Preserve legacy XML data without exposing its removed field.
