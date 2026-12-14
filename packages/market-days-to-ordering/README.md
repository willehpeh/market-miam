# market-days-to-ordering

The bridge from Market Days to Ordering: it follows Market Days' events on the log and sends Ordering
its commands, in Ordering's words. It translates and never decides. The one package that depends on
both contexts besides the api, which depends on it (ADRs 0066, 0070).
