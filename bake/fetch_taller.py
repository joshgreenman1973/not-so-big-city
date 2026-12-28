"""Filings for floors added to a building already standing, from the Department of Buildings' current and older systems. No names are kept. -> raw/taller/*.json"""
import sys; sys.path.insert(0,'bake'); import json,os
from fetch_newer import soda
def keep(n,r,least): assert len(r)>=least,(n,len(r)); json.dump(r,open(f'raw/taller/{n}.json','w')); print(n,len(r),flush=True)
def now(): keep('now',soda('w9ak-ipjd',{'$where':"job_type in('Alteration CO','ALT-CO - New Building with Existing Elements to Remain') and proposed_height is not null",'$select':'job_filing_number,bin,filing_status,existing_stories,existing_height,proposed_no_of_stories,proposed_height,signoff_date,first_permit_date,house_no,street_name,job_type','$order':':id'}),10000)
def old(): keep('old',soda('ic3t-wcy2',{'$where':"job_type='A1' and vertical_enlrgmt='Y'",'$select':'job__,bin__,job_status_descrp,existingno_of_stories,proposed_no_of_stories,existing_height,proposed_height,signoff_date,house__,street_name','$order':':id'}),3000)
if __name__=='__main__': os.makedirs('raw/taller',exist_ok=True); [globals()[k]() for k in (sys.argv[1:] or ['now','old'])]
