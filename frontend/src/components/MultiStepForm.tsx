import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ChevronLeft, Check } from 'lucide-react';

interface Step {
  id: string;
  title: string;
  component: React.ReactNode;
  validation?: () => boolean;
}

interface MultiStepFormProps {
  steps: Step[];
  onSubmit: (data: any) => Promise<void>;
  initialData?: any;
  autoSaveKey?: string;
}

const MultiStepForm: React.FC<MultiStepFormProps> = ({
  steps,
  onSubmit,
  initialData = {},
  autoSaveKey,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState(initialData);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Auto-save to localStorage
  useEffect(() => {
    if (autoSaveKey) {
      const saved = localStorage.getItem(autoSaveKey);
      if (saved) {
        try {
          setFormData({ ...formData, ...JSON.parse(saved) });
        } catch (e) {
          console.error('Failed to load saved form data');
        }
      }
    }
  }, [autoSaveKey]);

  useEffect(() => {
    if (autoSaveKey) {
      const timeout = setTimeout(() => {
        localStorage.setItem(autoSaveKey, JSON.stringify(formData));
      }, 30000); // Auto-save every 30 seconds
      return () => clearTimeout(timeout);
    }
  }, [formData, autoSaveKey]);


  const validateStep = (): boolean => {
    const step = steps[currentStep];
    if (step.validation) {
      const isValid = step.validation();
      if (!isValid) {
        setErrors({ general: 'Please complete all required fields' });
        return false;
      }
    }
    return true;
  };

  const nextStep = () => {
    if (validateStep()) {
      if (currentStep < steps.length - 1) {
        setCurrentStep(currentStep + 1);
      }
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async () => {
    if (!validateStep()) return;

    setIsSubmitting(true);
    try {
      await onSubmit(formData);
      if (autoSaveKey) {
        localStorage.removeItem(autoSaveKey);
      }
    } catch (error: any) {
      setErrors({ submit: error.message || 'Failed to submit form' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const progress = ((currentStep + 1) / steps.length) * 100;

  return (
    <div className="multi-step-form">
      {/* Progress Bar */}
      <div className="form-progress">
        <div className="progress-bar" style={{ width: `${progress}%` }} />
        <div className="progress-steps">
          {steps.map((step, index) => (
            <div
              key={step.id}
              className={`progress-step ${index <= currentStep ? 'completed' : ''} ${index === currentStep ? 'active' : ''}`}
            >
              {index < currentStep ? (
                <Check size={16} />
              ) : (
                <span>{index + 1}</span>
              )}
              <span className="step-label">{step.title}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Form Content */}
      <div className="form-content">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
          >
            {steps[currentStep].component}
          </motion.div>
        </AnimatePresence>

        {errors.general && (
          <div className="error-message">{errors.general}</div>
        )}
        {errors.submit && (
          <div className="error-message">{errors.submit}</div>
        )}
      </div>

      {/* Navigation */}
      <div className="form-navigation">
        <button
          type="button"
          onClick={prevStep}
          disabled={currentStep === 0}
          className="btn btn-secondary"
        >
          <ChevronLeft size={18} />
          Previous
        </button>

        {currentStep < steps.length - 1 ? (
          <button
            type="button"
            onClick={nextStep}
            className="btn btn-primary"
          >
            Next
            <ChevronRight size={18} />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="btn btn-primary"
          >
            {isSubmitting ? 'Submitting...' : 'Submit'}
          </button>
        )}
      </div>
    </div>
  );
};

export default MultiStepForm;
