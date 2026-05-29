from sqlalchemy import create_engine, Column, Integer, String, Boolean
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = "sqlite:///./safeguard.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

class Employee(Base):
    __tablename__ = "employees"
    
    id = Column(Integer, primary_key=True, index=True)
    aruco_id = Column(Integer, unique=True, index=True)
    name = Column(String, index=True)
    role = Column(String)
    department = Column(String)
    is_active = Column(Boolean, default=True)

def init_db():
    print("Creating tables...")
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    
    # Check if we already have records
    existing = db.query(Employee).first()
    if existing:
        print("Database already populated. Updating/Syncing might be needed.")
    else:
        print("Registering ArUco IDs into database...")
        # Details for IDs 0 to 9
        employees_data = [
            {"aruco_id": 0, "name": "Alice Smith", "role": "Manager", "department": "Operations"},
            {"aruco_id": 1, "name": "Bob Johnson", "role": "Engineer", "department": "IT"},
            {"aruco_id": 2, "name": "Charlie Brown", "role": "Technician", "department": "Maintenance"},
            {"aruco_id": 3, "name": "Diana Prince", "role": "Security Head", "department": "Security"},
            {"aruco_id": 4, "name": "Evan Wright", "role": "Analyst", "department": "Data"},
            {"aruco_id": 5, "name": "Fiona Gallagher", "role": "HR Manager", "department": "HR"},
            {"aruco_id": 6, "name": "George Miller", "role": "Contractor", "department": "Logistics"},
            {"aruco_id": 7, "name": "Hannah Abbott", "role": "Engineer", "department": "IT"},
            {"aruco_id": 8, "name": "Ian Malcolm", "role": "Consultant", "department": "Strategy"},
            {"aruco_id": 9, "name": "Jane Doe", "role": "Guest", "department": "Visitor"}
        ]
        
        for data in employees_data:
            emp = Employee(**data)
            db.add(emp)
        db.commit()
        print("Successfully registered 10 ArUco IDs!")
        
    db.close()

if __name__ == "__main__":
    init_db()
