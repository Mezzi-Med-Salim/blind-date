import { RecruitmentController } from '../controllers/RecruitmentController';
import { AuthMiddleware, RoleMiddleware, ValidationMiddleware as V } from '../middlewares';
import { idParams } from '../validators/common';
import { RecruitmentSchemas } from '../validators/schemas';
import { BaseRouter } from './BaseRouter';

export class RecruitmentRouter extends BaseRouter {
  constructor(private readonly controller: RecruitmentController, auth: AuthMiddleware) {
    super('/recruitment', auth);
  }

  protected registerRoutes(): void {
    const c = this.controller;
    this.router.use(this.auth.authenticate, RoleMiddleware.staff);
    this.router.get('/positions', V.validate({ query: RecruitmentSchemas.positionList }), c.listPositions);
    this.router.post('/positions', V.validate({ body: RecruitmentSchemas.position }), c.createPosition);
    this.router.put('/positions/:id', V.validate({ params: idParams, body: RecruitmentSchemas.positionUpdate }), c.updatePosition);
    this.router.delete('/positions/:id', V.validate({ params: idParams }), c.deletePosition);
    this.router.get('/candidates', V.validate({ query: RecruitmentSchemas.candidateList }), c.listCandidates);
    this.router.post('/candidates', V.validate({ body: RecruitmentSchemas.candidate }), c.createCandidate);
    this.router.put('/candidates/:id', V.validate({ params: idParams, body: RecruitmentSchemas.candidateUpdate }), c.updateCandidate);
    this.router.patch('/candidates/:id/stage', V.validate({ params: idParams, body: RecruitmentSchemas.stage }), c.moveStage);
    this.router.delete('/candidates/:id', V.validate({ params: idParams }), c.deleteCandidate);
  }
}
