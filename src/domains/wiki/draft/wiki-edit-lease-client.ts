/** NG-774-P3 — thin helpers around lease APIs for ownership chrome. */

export {
  acquireWikiEditLease,
  fetchWikiEditLease,
  releaseWikiEditLease,
  renewWikiEditLease,
  requestWikiEditHandoff,
  resolveWikiEditHandoff,
  type WikiEditLeaseDto,
} from '../api/wiki-api';
