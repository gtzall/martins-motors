import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Every test file gets its own empty local store; Blob is never touched.
delete process.env.BLOB_READ_WRITE_TOKEN;
process.env.MM_DATA_DIR = mkdtempSync(join(tmpdir(), "mm-test-"));
