package usecase

import (
	"context"
	"fmt"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
)

type UpdateMentionUsecase struct {
	repo domain.ReportRepository
}

func NewUpdateMentionUsecase(repo domain.ReportRepository) *UpdateMentionUsecase {
	return &UpdateMentionUsecase{repo: repo}
}

func (uc *UpdateMentionUsecase) Execute(ctx context.Context, userID string, allowMention bool) (string, error) {
	report, err := uc.repo.GetReport(ctx, userID)
	if err != nil {
		return "", err
	}
	if report == nil {
		return "", fmt.Errorf("user tidak ditemukan")
	}

	report.AllowMention = allowMention
	if err := uc.repo.UpsertReport(ctx, report); err != nil {
		return "", err
	}

	if allowMention {
		return "Izin mention untuk pengingat WhatsApp sudah diaktifkan.", nil
	}
	return "Izin mention untuk pengingat WhatsApp sudah dinonaktifkan.", nil
}
