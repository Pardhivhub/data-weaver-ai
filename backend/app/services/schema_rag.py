import json
import numpy as np
from sentence_transformers import SentenceTransformer

class SchemaRAG:
    def __init__(self):
        self.model=SentenceTransformer("all-MiniLM-L6-v2")
        self.emb={}
        self.meta={}

    def index(self,json_file):
        data=json.load(open(json_file))
        for t in data:
            text=f"{t['table_name']} {' '.join(t['schema']['columns'])} {t['metadata']['description']}"
            self.emb[t['table_name']]=self.model.encode(text)
            self.meta[t['table_name']]=t

    def search(self,query,top_k=3):
        q=self.model.encode(query)
        sims=[]
        for k,v in self.emb.items():
            sims.append((k,float(np.dot(q,v)/(np.linalg.norm(q)*np.linalg.norm(v)))))
        sims.sort(key=lambda x:x[1],reverse=True)
        return sims[:top_k]
