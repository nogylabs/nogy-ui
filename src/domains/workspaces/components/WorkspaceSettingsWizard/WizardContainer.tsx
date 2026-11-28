import { useState, useEffect } from 'react';
import { WizardState, WizardStep, WizardProps } from './types/wizard.types';
import ActivityTypesStep from './steps/ActivityTypesStep';
import ActivityFlowsStep from './steps/ActivityFlowsStep';
import FieldsStep from './steps/FieldsStep';
import ScreensStep from './steps/ScreensStep';
import { showNotice } from '../../../../shared/components/notice';

const steps: WizardStep[] = [
  { id: 1, title: 'Activity Types', component: ActivityTypesStep },
  { id: 2, title: 'Activity Flows', component: ActivityFlowsStep },
  { id: 3, title: 'Fields', component: FieldsStep },
  { id: 4, title: 'Screens', component: ScreensStep },
];

function stepCanProceed(step: number, data: WizardState['data']): boolean {
  if (step === 1) return Boolean(data.activityTypeSchemeId);
  if (step === 2) return Boolean(data.activityFlowSchemaId);
  if (step === 3) return Boolean(data.fieldSchemeId);
  if (step === 4) return Boolean(data.screenSchemeId);
  return false;
}

export default function WizardContainer({ workspaceId, initialConfiguration, onComplete, onCancel }: WizardProps & { initialConfiguration?: any }) {
  const [wizardState, setWizardState] = useState<WizardState>({
    currentStep: 1,
    completedSteps: [],
    data: initialConfiguration || {}
  });

  useEffect(() => {
    if (!initialConfiguration || Object.keys(initialConfiguration).length === 0) {
      const savedState = localStorage.getItem(`wizard-state-${workspaceId}`);
      if (savedState) {
        try {
          const parsedState = JSON.parse(savedState);
          setWizardState(parsedState);
        } catch (error) {
          console.error('Failed to parse saved wizard state:', error);
        }
      }
    }
  }, [workspaceId, initialConfiguration]);

  useEffect(() => {
    localStorage.setItem(`wizard-state-${workspaceId}`, JSON.stringify(wizardState));
  }, [wizardState, workspaceId]);

  const goToNextStep = () => {
    if (wizardState.currentStep < steps.length) {
      setWizardState(prev => ({
        ...prev,
        currentStep: prev.currentStep + 1,
        completedSteps: [...prev.completedSteps, prev.currentStep]
      }));
    } else {
      handleComplete();
    }
  };

  const goToPreviousStep = () => {
    if (wizardState.currentStep > 1) {
      setWizardState(prev => ({
        ...prev,
        currentStep: prev.currentStep - 1
      }));
    }
  };

  const updateWizardData = (data: Partial<WizardState['data']>) => {
    setWizardState(prev => ({
      ...prev,
      data: { ...prev.data, ...data }
    }));
  };

  const handleComplete = () => {
    setTimeout(() => {
      const complete = async () => {
        try {
          const savedState = localStorage.getItem(`wizard-state-${workspaceId}`);
          const state = savedState ? JSON.parse(savedState) : wizardState;

          const token = localStorage.getItem('token');
          const base = (window as any)._env_?.REACT_APP_API_BASE_URL;

          const payload = {
            activityTypeSchemeId: state.data.activityTypeSchemeId,
            activityFlowSchemaId: state.data.activityFlowSchemaId,
            fieldSchemeId: state.data.fieldSchemeId,
            screenSchemeId: state.data.screenSchemeId
          };

          const response = await fetch(`${base}/api/workspaces/${workspaceId}/schemes`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify(payload)
          });

          if (!response.ok) {
            const error = await response.json();
            console.error('Failed to save workspace configuration:', error);
            showNotice({ variant: 'warning', message: 'Failed to save workspace configuration. Please try again.' });
            return;
          }

          localStorage.removeItem(`wizard-state-${workspaceId}`);
          onComplete();
        } catch (error) {
          console.error('Failed to save workspace configuration:', error);
          showNotice({ variant: 'warning', message: 'Failed to save workspace configuration. Please try again.' });
        }
      };

      complete();
    }, 100);
  };

  const currentStep = steps.find(step => step.id === wizardState.currentStep);

  if (!currentStep) {
    return <div>Invalid step</div>;
  }

  const CurrentStepComponent = currentStep.component;
  const canProceed = stepCanProceed(wizardState.currentStep, wizardState.data);
  const isLastStep = wizardState.currentStep === steps.length;

  return (
    <div style={containerStyle}>
      <div style={progressStyle}>
        {steps.map((step, index) => (
          <div key={step.id} style={progressItemStyle}>
            <div style={{
              ...progressStepStyle,
              backgroundColor: wizardState.currentStep >= step.id ? '#000' : '#E5E7EB',
              color: wizardState.currentStep >= step.id ? '#fff' : '#6B7280'
            }}>
              {step.id}
            </div>
            <span style={{
              ...progressLabelStyle,
              color: wizardState.currentStep >= step.id ? '#000' : '#6B7280'
            }}>
              {step.title}
            </span>
            {index < steps.length - 1 && (
              <div style={{
                ...progressLineStyle,
                backgroundColor: wizardState.currentStep > step.id ? '#000' : '#E5E7EB'
              }} />
            )}
          </div>
        ))}
      </div>

      <div style={contentStyle}>
        <CurrentStepComponent
          workspaceId={workspaceId}
          wizardState={wizardState}
          onNext={goToNextStep}
          onPrevious={goToPreviousStep}
          onComplete={handleComplete}
          onCancel={onCancel}
          updateData={updateWizardData}
        />
      </div>

      <div style={footerSeparatorStyle} />
      <div style={footerStyle}>
        <button type="button" onClick={onCancel} style={secondaryButtonStyle}>
          Cancel
        </button>
        {wizardState.currentStep > 1 ? (
          <button type="button" onClick={goToPreviousStep} style={secondaryButtonStyle}>
            Back
          </button>
        ) : null}
        <button
          type="button"
          onClick={goToNextStep}
          disabled={!canProceed}
          style={{
            ...primaryButtonStyle,
            opacity: canProceed ? 1 : 0.5,
            cursor: canProceed ? 'pointer' : 'not-allowed',
          }}
        >
          {isLastStep ? 'Finish' : 'Next'}
        </button>
      </div>
    </div>
  );
}

const containerStyle: React.CSSProperties = {
  padding: '24px 32px',
  maxWidth: 1200,
  margin: '0 auto'
};

const progressStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  marginBottom: 24,
  padding: '20px 0',
  borderBottom: '1px solid #EAECF0'
};

const progressItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  position: 'relative'
};

const progressStepStyle: React.CSSProperties = {
  width: 32,
  height: 32,
  borderRadius: '50%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 14,
  fontWeight: 600,
  marginRight: 8
};

const progressLabelStyle: React.CSSProperties = {
  fontSize: 14,
  fontWeight: 500,
  marginRight: 16
};

const progressLineStyle: React.CSSProperties = {
  width: 40,
  height: 2,
  marginRight: 16
};

const contentStyle: React.CSSProperties = {
  minHeight: 320,
  padding: '8px 0 0'
};

const footerSeparatorStyle: React.CSSProperties = {
  marginTop: 24,
  borderTop: '1px solid #EAECF0'
};

const footerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  alignItems: 'center',
  gap: 8,
  paddingTop: 16
};

const secondaryButtonStyle: React.CSSProperties = {
  padding: '8px 16px',
  background: 'var(--ng-surface-panel, #F9FAFB)',
  border: '1px solid var(--ng-border, #EAECF0)',
  borderRadius: 6,
  fontSize: 14,
  color: 'var(--ng-fg, #344054)',
  cursor: 'pointer'
};

const primaryButtonStyle: React.CSSProperties = {
  padding: '8px 16px',
  background: 'var(--ng-primary, #111827)',
  border: '1px solid var(--ng-primary, #111827)',
  borderRadius: 6,
  fontSize: 14,
  color: 'var(--ng-primary-fg, #fff)',
  cursor: 'pointer'
};
