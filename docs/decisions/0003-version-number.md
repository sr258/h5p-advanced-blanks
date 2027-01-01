# 3. Release as 2.20.0 instead of 2.0.0

Date: 2027-01-01

Status: accepted

## Context

Sebastian approved 2.0.0. After that we found a problem in H5P core (`h5p-content-upgrade-process.js`): an
upgrade step runs only if its minor version is higher than the minor version of the old content. The major
version is not considered. Running that code gave:

| Upgrade | Steps run |
| --- | --- |
| 1.1, 1.2, 1.4 or 1.5 to 2.0 | **none** |
| 1.1, 1.2, 1.4 or 1.5 to 2.6 | the 2.6 step |
| 1.5 to 1.6 | the 1.6 step |

With 2.0.0, old content would be labelled 2.0 but stay in the old format. H5P's PHP servers then drop the
unknown fields (`h5p.classes.php`), which means the answers. Not checked for Lumi.

## Decision

Release as 2.20.0 with a single upgrade step for all older shapes (Sebastian, 2027-01-01).

## Alternatives

- 1.6.0: works, but NDLA will probably use 1.6 next, and it hides how big the change is.
- 2.6.0: works until someone has content from a 1.6 version.

## Consequences

- The first 2.x version has an unusual number; the changelog explains it.
- The upgrade works for every 1.x version below 1.20.
