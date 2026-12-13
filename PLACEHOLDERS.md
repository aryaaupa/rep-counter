# Items requiring author confirmation before submission

Nothing below has been filled in for you. In `manuscript/manuscript.tex` and the cover letter they appear in red brackets.

1. **Ethics.** Confirm with UT Austin that secondary analysis of public deidentified data needs no IRB determination, or state the determination.
2. **AI-use statement.** Confirm that the authors have verified the code, every reported number against `results/summary.json`, and the references.
3. **Repository.** Make `aryaaupa/rep-counter` public, add a LICENSE (code licence of your choice), and deposit a release in an archive (e.g. Zenodo) to obtain a DOI. Insert the URL and DOI in Methods, Data availability, the reference list if cited, and the cover letter.
4. **Funding.** Confirm "The authors received no specific funding for this work," or list funders.
5. **Competing interests.** Both authors develop Bazi. State any equity, company role or other financial interest.
6. **CRediT author contributions.** Agree the roles for each author.
7. **UI-PRMD provenance.** Download the official release from https://webpages.uidaho.edu/ui-prmd/, re-run `src/extract_uiprmd.py`, and confirm `data/uiprmd/uiprmd_knee.json` is unchanged (or re-run `run_all.sh`).
8. **Co-author approval.** Ana Laura Tamez must approve the final manuscript.
9. **Cover letter.** Submission date; optional suggested reviewers or editors; preprint server and DOI if posted.
10. **Bazi code licence and commit.** The code under test is vendored from the Bazi repository (commit `5301338`). Confirm you are willing to publish these three files under the licence you choose.
