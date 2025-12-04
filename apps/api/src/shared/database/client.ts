// Re-export database utilities for cleaner imports
export {
  pool,
  query,
  getClient,
  transaction,
  checkDatabaseHealth,
  closeDatabasePool,
} from "../../config/database";
